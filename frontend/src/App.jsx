// frontend/src/App.jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

function App() {
  const [adminKey, setAdminKey] = useState(localStorage.getItem('adminKey') || '');
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('adminKey'));
  
  const [sundayDate, setSundayDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  
  const [devotees, setDevotees] = useState([]);
  const [lotteryResults, setLotteryResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState(''); // 'success' or 'error'

  // Axios instance with interceptor
  const apiClient = axios.create({
    baseURL: API_URL,
  });
  apiClient.interceptors.request.use(
    (config) => {
      const key = localStorage.getItem('adminKey') || '';
      config.headers['x-admin-key'] = key;
      return config;
    },
    (error) => Promise.reject(error)
  );

  // Helper to clear message after 5 seconds
  const showMessage = (text, type = 'success') => {
    setMessage(text);
    setMessageType(type);
    setTimeout(() => {
      setMessage('');
      setMessageType('');
    }, 5000);
  };

  useEffect(() => {
    if (isAuthenticated && sundayDate) {
      fetchDevotees();
      fetchResults();
    }
  }, [sundayDate, isAuthenticated]);

  const fetchDevotees = async () => {
    try {
      const res = await apiClient.get(`/devotees?sunday_date=${sundayDate}`);
      setDevotees(res.data);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchResults = async () => {
    try {
      const res = await apiClient.get(`/lottery/results?sunday_date=${sundayDate}`);
      setLotteryResults(res.data);
    } catch (error) {
      setLotteryResults([]);
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    if (adminKey.trim()) {
      localStorage.setItem('adminKey', adminKey);
      setIsAuthenticated(true);
      showMessage('Authenticated successfully!', 'success');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminKey');
    setAdminKey('');
    setIsAuthenticated(false);
    showMessage('Logged out.', 'error');
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!firstName || !lastName || !phone || !city) {
      showMessage('Please fill in all fields.', 'error');
      return;
    }
    if (phone.length !== 10) {
      showMessage('Phone number must be exactly 10 digits.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.post('/devotees', {
        first_name: firstName,
        last_name: lastName,
        phone: phone,
        city: city,
        sunday_date: sundayDate,
      });
      showMessage(res.data.message, 'success');
      setFirstName('');
      setLastName('');
      setPhone('');
      setCity('');
      fetchDevotees(); // Refresh the list
    } catch (error) {
      showMessage('Error registering devotee. Check console.', 'error');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleRunLottery = async () => {
    if (devotees.length === 0) {
      showMessage('No devotees registered to run lottery.', 'error');
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/lottery/run', {
        sunday_date: sundayDate,
      });
      showMessage('Lottery generated successfully!', 'success');
      // Fetch fresh results from GET endpoint (includes all fields)
      await fetchResults();
    } catch (error) {
      showMessage('Error running lottery.', 'error');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // ---------- LOGIN SCREEN ----------
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-orange-50">
        <div className="bg-white p-8 rounded-lg shadow-lg w-96 border-t-4 border-orange-600">
          <h1 className="text-2xl font-bold text-orange-800 text-center mb-2">🙏 Bhuvaji Darshan</h1>
          <p className="text-gray-500 text-center mb-6">Admin Login</p>
          <form onSubmit={handleLogin}>
            <input
              type="password"
              placeholder="Enter Admin Key"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded mb-4 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <button type="submit" className="w-full bg-orange-600 text-white py-2 rounded hover:bg-orange-700 transition">
              Login
            </button>
          </form>
          {message && (
            <p className={`mt-4 text-center text-sm ${messageType === 'error' ? 'text-red-500' : 'text-green-600'}`}>
              {message}
            </p>
          )}
        </div>
      </div>
    );
  }

  // ---------- MAIN DASHBOARD ----------
  return (
    <div className="min-h-screen bg-orange-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-lg shadow">
          <h1 className="text-2xl font-bold text-orange-800">🙏 Bhuvaji Darshan Manager</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500">Date: {sundayDate}</span>
            <button onClick={handleLogout} className="text-sm bg-gray-200 px-3 py-1 rounded hover:bg-gray-300">
              Logout
            </button>
          </div>
        </div>

        {/* Date Picker */}
        <div className="mb-4">
          <label className="font-semibold text-gray-700 mr-2">Select Sunday:</label>
          <input
            type="date"
            value={sundayDate}
            onChange={(e) => setSundayDate(e.target.value)}
            className="border p-2 rounded bg-white"
          />
        </div>

        {/* Registration Form */}
        <div className="bg-white p-6 rounded-lg shadow mb-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">📝 Register New Devotee</h2>
          <form onSubmit={handleRegister} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-sm font-medium text-gray-700">First Name</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded mt-1 focus:ring-2 focus:ring-orange-500"
                placeholder="e.g. Rajesh"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded mt-1 focus:ring-2 focus:ring-orange-500"
                placeholder="e.g. Kumar"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Phone (10 digits)</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="w-full p-2 border border-gray-300 rounded mt-1 focus:ring-2 focus:ring-orange-500"
                placeholder="9876543210"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded mt-1 focus:ring-2 focus:ring-orange-500"
                placeholder="e.g. Ahmedabad"
                required
              />
            </div>
            <div className="md:col-span-4 flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="bg-orange-600 text-white px-8 py-2 rounded hover:bg-orange-700 transition disabled:opacity-50"
              >
                {loading ? 'Adding...' : 'Register'}
              </button>
            </div>
          </form>
          {message && (
            <p className={`mt-3 text-sm ${messageType === 'error' ? 'text-red-600' : 'text-green-600'}`}>
              {message}
            </p>
          )}
        </div>

        {/* Registered Devotees Table */}
        <div className="bg-white p-6 rounded-lg shadow mb-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            📋 Registered Devotees ({devotees.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="p-2 border">Token #</th>
                  <th className="p-2 border">First Name</th>
                  <th className="p-2 border">Last Name</th>
                  <th className="p-2 border">Phone</th>
                  <th className="p-2 border">City</th>
                </tr>
              </thead>
              <tbody>
                {devotees.map((d) => (
                  <tr key={d.id} className="hover:bg-gray-50">
                    <td className="p-2 border text-center font-bold">{d.token_number}</td>
                    <td className="p-2 border">{d.first_name}</td>
                    <td className="p-2 border">{d.last_name}</td>
                    <td className="p-2 border">{d.phone}</td>
                    <td className="p-2 border">{d.city}</td>
                  </tr>
                ))}
                {devotees.length === 0 && (
                  <tr>
                    <td colSpan="5" className="p-4 text-center text-gray-400">No devotees registered for this date.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lottery Section */}
        <div className="bg-white p-6 rounded-lg shadow mb-6 border-2 border-orange-200">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-800">🎲 Darshan Lottery</h2>
            <button
              onClick={handleRunLottery}
              disabled={loading || devotees.length === 0}
              className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 transition disabled:opacity-50"
            >
              {loading ? 'Running...' : '⚡ Generate Darshan Sequence'}
            </button>
          </div>

          <h3 className="text-lg font-medium text-gray-700 mb-2">✅ Final Darshan Queue</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-orange-100">
                  <th className="p-2 border">Position</th>
                  <th className="p-2 border">Devotee Name</th>
                  <th className="p-2 border">Phone</th>
                  <th className="p-2 border">City</th>
                  <th className="p-2 border">Original Token</th>
                </tr>
              </thead>
              <tbody>
                {lotteryResults.map((r) => (
                  <tr key={r.final_position} className="hover:bg-orange-50">
                    <td className="p-2 border text-center font-bold text-orange-700">#{r.final_position}</td>
                    <td className="p-2 border">{r.first_name} {r.last_name}</td>
                    <td className="p-2 border">{r.phone}</td>
                    <td className="p-2 border">{r.city}</td>
                    <td className="p-2 border text-center">{r.token_number}</td>
                  </tr>
                ))}
                {lotteryResults.length === 0 && (
                  <tr>
                    <td colSpan="5" className="p-4 text-center text-gray-400">
                      Lottery not run yet. Click "Generate Darshan Sequence".
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;