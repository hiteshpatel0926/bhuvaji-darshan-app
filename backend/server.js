// backend/server.js
const express = require('express');
const cors = require('cors');
const pool = require('./db');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// --- Helper: Admin Authentication ---
const authenticate = (req, res, next) => {
    const key = req.headers['x-admin-key'];
    if (!key || key !== process.env.ADMIN_KEY) {
        return res.status(401).json({ error: 'Unauthorized access' });
    }
    next();
};

// ==========================================
// 1. API: REGISTER A DEVOTEE (Master + Attendance)
// ==========================================
app.post('/api/devotees', authenticate, async (req, res) => {
    try {
        const { first_name, last_name, phone, city, sunday_date } = req.body;

        // Step A: Upsert into Master Table (if phone exists, update details)
        const upsertDevotee = await pool.query(
            `INSERT INTO devotees (first_name, last_name, phone, city) 
             VALUES ($1, $2, $3, $4) 
             ON CONFLICT (phone) DO UPDATE SET 
                 first_name = EXCLUDED.first_name,
                 last_name = EXCLUDED.last_name,
                 city = EXCLUDED.city
             RETURNING id`,
            [first_name, last_name, phone, city]
        );
        const devoteeId = upsertDevotee.rows[0].id;

        // Step B: Get the next token number for this specific Sunday
        const maxTokenQuery = await pool.query(
            'SELECT COALESCE(MAX(token_number), 0) as max_token FROM sunday_attendance WHERE sunday_date = $1',
            [sunday_date]
        );
        const nextToken = maxTokenQuery.rows[0].max_token + 1;

        // Step C: Register attendance for this Sunday
        await pool.query(
            'INSERT INTO sunday_attendance (devotee_id, sunday_date, token_number) VALUES ($1, $2, $3)',
            [devoteeId, sunday_date, nextToken]
        );

        // Step D: Fetch full details to return to frontend
        const result = await pool.query(
            `SELECT d.id, d.first_name, d.last_name, d.phone, d.city, sa.token_number, sa.sunday_date
             FROM devotees d
             JOIN sunday_attendance sa ON d.id = sa.devotee_id
             WHERE d.id = $1 AND sa.sunday_date = $2`,
            [devoteeId, sunday_date]
        );

        res.status(201).json({
            message: `Devotee registered successfully! Token #${nextToken}`,
            devotee: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==========================================
// 2. API: GET ALL DEVOTEES FOR A SUNDAY
// ==========================================
app.get('/api/devotees', async (req, res) => {
    try {
        const { sunday_date } = req.query;
        const result = await pool.query(
            `SELECT d.id, d.first_name, d.last_name, d.phone, d.city, sa.token_number
             FROM sunday_attendance sa
             JOIN devotees d ON sa.devotee_id = d.id
             WHERE sa.sunday_date = $1
             ORDER BY sa.token_number ASC`,
            [sunday_date]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==========================================
// 3. API: THE MAGICAL LOTTERY ALGORITHM
// ==========================================
app.post('/api/lottery/run', authenticate, async (req, res) => {
    try {
        const { sunday_date } = req.body;

        // Fetch all attendees for this Sunday, sorted by Token (1, 2, 3...)
        const attendeesRes = await pool.query(
            `SELECT d.id, d.first_name, d.last_name, sa.token_number
             FROM sunday_attendance sa
             JOIN devotees d ON sa.devotee_id = d.id
             WHERE sa.sunday_date = $1
             ORDER BY sa.token_number ASC`,
            [sunday_date]
        );
        const attendees = attendeesRes.rows;

        if (attendees.length === 0) {
            return res.status(400).json({ error: 'No devotees registered for this date.' });
        }

        // --- THE ALGORITHM (Token #1 picks first, Token #2 picks next...) ---
        let availablePositions = Array.from({ length: attendees.length }, (_, i) => i + 1);
        let assignedResults = [];

        for (let i = 0; i < attendees.length; i++) {
            const randomIndex = Math.floor(Math.random() * availablePositions.length);
            const assignedPosition = availablePositions[randomIndex];
            
            assignedResults.push({
                devotee_id: attendees[i].id,
                devotee_name: `${attendees[i].first_name} ${attendees[i].last_name}`,
                token_number: attendees[i].token_number,
                final_position: assignedPosition
            });
            availablePositions.splice(randomIndex, 1);
        }

        // Sort by final position for the queue
        assignedResults.sort((a, b) => a.final_position - b.final_position);

        // Delete old lottery results for this Sunday
        await pool.query('DELETE FROM lottery_results WHERE sunday_date = $1', [sunday_date]);

        // Insert new results
        for (let item of assignedResults) {
            await pool.query(
                'INSERT INTO lottery_results (devotee_id, sunday_date, final_position) VALUES ($1, $2, $3)',
                [item.devotee_id, sunday_date, item.final_position]
            );
        }

        res.status(201).json({
            message: 'Lottery generated successfully!',
            results: assignedResults
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==========================================
// 4. API: GET LOTTERY RESULTS
// ==========================================

app.get('/api/lottery/results', async (req, res) => {
    try {
        const { sunday_date } = req.query;
        const result = await pool.query(
            `SELECT d.first_name, d.last_name, d.phone, d.city, sa.token_number, lr.final_position
             FROM lottery_results lr
             JOIN devotees d ON lr.devotee_id = d.id
             JOIN sunday_attendance sa ON sa.devotee_id = d.id AND sa.sunday_date = lr.sunday_date
             WHERE lr.sunday_date = $1
             ORDER BY lr.final_position ASC`,
            [sunday_date]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Start the server
app.listen(PORT, () => {
    console.log(`🚀 Backend running on http://localhost:${PORT}`);
});