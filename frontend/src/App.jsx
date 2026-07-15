import React, { useState, useEffect } from 'react';
import GraphCanvas from './GraphCanvas';

function App() {
  const [users, setUsers] = useState([]);
  const [graphData, setGraphData] = useState(null);
  const [graphLoading, setGraphLoading] = useState(false);
  const [graphError, setGraphError] = useState(null);
  const [dbStatus, setDbStatus] = useState({ status: 'checking', uri: '', error: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('graph'); // 'graph' | 'users'

  // מצב (State) עבור הטופס ליצירת משתמש חדש
  const [newUser, setNewUser] = useState({ name: '', email: '', phone: '' });
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);

  const fetchGraphData = async () => {
    setGraphLoading(true);
    setGraphError(null);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/graph');
      if (!res.ok) throw new Error(`Graph API error: ${res.status}`);
      const data = await res.json();
      setGraphData(data);
    } catch (err) {
      setGraphError(err.message);
    } finally {
      setGraphLoading(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch connection health status
      try {
        const statusRes = await fetch('http://127.0.0.1:8000/api/status');
        if (statusRes.ok) {
          const statusData = await statusRes.json();
          setDbStatus(statusData);
        } else {
          setDbStatus({ status: 'disconnected', uri: '', error: 'Backend status endpoint failed' });
        }
      } catch (statusErr) {
        setDbStatus({ status: 'disconnected', uri: '', error: 'Cannot reach backend server' });
      }

      // 2. Fetch users and friends list
      const usersRes = await fetch('http://127.0.0.1:8000/api/users');
      if (!usersRes.ok) {
        throw new Error(`API returned error: ${usersRes.status} ${usersRes.statusText}`);
      }
      const usersData = await usersRes.json();
      setUsers(usersData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchGraphData();
  }, []);

  // פונקציה לשליחת משתמש חדש (CREATE) ובדיקת האילוצים
  const handleCreateUser = async (e) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    try {
      const res = await fetch('http://127.0.0.1:8000/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser),
      });

      const data = await res.json();

      if (!res.ok) {
        // מציג את שגיאת האילוץ (Constraint Violation) שמגיעה מה-API
        throw new Error(data.detail || 'Failed to create user');
      }

      setFormSuccess(`User ${data.name} created successfully!`);
      setNewUser({ name: '', email: '', phone: '' }); // איפוס הטופס
      fetchData(); // רענון הרשימה
      fetchGraphData(); // רענון הגרף
    } catch (err) {
      setFormError(err.message);
    }
  };

  // פונקציה למחיקת משתמש (DELETE)
  const handleDeleteUser = async (email) => {
    if (!window.confirm(`Are you sure you want to delete ${email}?`)) return;

    try {
      const res = await fetch(`http://127.0.0.1:8000/api/users/${email}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Failed to delete user');
      }

      fetchData(); // רענון הרשימה
      fetchGraphData(); // רענון הגרף
    } catch (err) {
      alert(err.message);
    }
  };

  // Helper to extract first initials for user avatar
  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <div className="app-container">
      {/* Header section with connection status */}
      <header className="app-header">
        <div className="app-title-container">
          <h1 className="app-title">Neo4j Migrations Sandbox</h1>

          <div className={`status-widget ${dbStatus.status}`}>
            <span className="status-dot"></span>
            <span>
              {dbStatus.status === 'checking' && 'Checking connection...'}
              {dbStatus.status === 'connected' && `Connected: ${dbStatus.uri}`}
              {dbStatus.status === 'disconnected' && 'Neo4j Disconnected'}
            </span>
          </div>
        </div>
        <p className="app-subtitle">
          A Full-Stack sandbox demonstrating automated Neo4j graph migrations. Modify schema constraints,
          run Cypher seed scripts using the CLI, and watch relationships render instantly.
        </p>
      </header>

      {/* --- Tab Navigation --- */}
      <div className="tab-nav">
        <button
          className={`tab-btn ${activeTab === 'graph' ? 'active' : ''}`}
          onClick={() => setActiveTab('graph')}
        >
          🕸️ Graph View
        </button>
        <button
          className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          👥 User Cards
        </button>
      </div>

      {/* ===== GRAPH TAB ===== */}
      {activeTab === 'graph' && (
        <section className="glass-panel graph-section">
          <div className="graph-section-header">
            <div>
              <h2 className="graph-section-title">🕸️ Live Graph Map</h2>
              <p className="graph-section-subtitle">
                Visual representation of all nodes &amp; relationships derived from the migration files.
              </p>
            </div>
            <button
              className="retry-button"
              onClick={fetchGraphData}
              style={{ height: '36px', fontSize: '0.85rem' }}
            >
              ↺ Refresh
            </button>
          </div>
          <GraphCanvas graphData={graphData} loading={graphLoading} error={graphError} />
        </section>
      )}

      {/* ===== USERS TAB ===== */}
      {activeTab === 'users' && (
        <>
          {/* --- טופס CRUD חדש לבדיקת אילוצים --- */}
          <section className="glass-panel" style={{ padding: '1.5rem' }}>
            <h3 style={{ color: 'var(--text-main)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>➕</span> Add New User (Constraint Test)
            </h3>
            <form onSubmit={handleCreateUser} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: '1', minWidth: '200px' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-dimmed)' }}>Full Name</label>
                <input
                  type="text"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  required
                  style={{ padding: '0.6rem', borderRadius: '6px', border: '1px solid #333', background: '#111', color: '#fff' }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: '1', minWidth: '200px' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-dimmed)' }}>Email (Unique Constraint)</label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  required
                  style={{ padding: '0.6rem', borderRadius: '6px', border: '1px solid #333', background: '#111', color: '#fff' }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: '1', minWidth: '200px' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-dimmed)' }}>Phone (Required Constraint)</label>
                <input
                  type="text"
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  placeholder="Must not be empty"
                  style={{ padding: '0.6rem', borderRadius: '6px', border: '1px solid #333', background: '#111', color: '#fff' }}
                />
              </div>
              <button type="submit" className="retry-button" style={{ margin: 0, height: '40px' }}>Add to Graph</button>
            </form>

            {formError && <p style={{ color: '#ff6b6b', marginTop: '1rem', fontSize: '0.9rem', background: 'rgba(255,107,107,0.1)', padding: '0.5rem', borderRadius: '4px' }}>⚠️ {formError}</p>}
            {formSuccess && <p style={{ color: '#51cf66', marginTop: '1rem', fontSize: '0.9rem', background: 'rgba(81,207,102,0.1)', padding: '0.5rem', borderRadius: '4px' }}>✅ {formSuccess}</p>}
          </section>

          {/* Main Grid: Shows loader, error, or lists the user cards */}
          <main>
            {loading ? (
              <div className="loading-container glass-panel">
                <div className="spinner"></div>
                <p className="loading-text">Fetching graph nodes &amp; relationships...</p>
              </div>
            ) : error ? (
              <div className="empty-container glass-panel">
                <p className="empty-text">Failed to fetch data: {error}</p>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-dimmed)', marginBottom: '1rem' }}>
                  Ensure your Python FastAPI server is running on port 8000 and the database is active.
                </p>
                <button className="retry-button" onClick={fetchData}>Retry Connection</button>
              </div>
            ) : users.length === 0 ? (
              <div className="empty-container glass-panel">
                <p className="empty-text">No user nodes found in the database.</p>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-dimmed)', marginBottom: '1rem' }}>
                  Your migrations might not have been applied yet, or the database is clean.
                </p>
                <button className="retry-button" onClick={fetchData}>Refresh</button>
              </div>
            ) : (
              <div className="users-grid">
                {users.map((user) => (
                  <div key={user.email} className="user-card glass-panel" style={{ position: 'relative' }}>
                    {/* כפתור מחיקה מהיר בפינת הכרטיס */}
                    <button
                      onClick={() => handleDeleteUser(user.email)}
                      style={{ position: 'absolute', top: '10px', right: '10px', background: 'none', border: 'none', color: '#ff6b6b', cursor: 'pointer', fontSize: '1.1rem' }}
                      title="Delete User"
                    >
                      🗑️
                    </button>

                    <div className="user-card-header">
                      <div className="user-avatar">{getInitials(user.name)}</div>
                      <div className="user-info">
                        <h3 className="user-name">{user.name}</h3>
                        <span className="user-email">{user.email}</span>
                        {/* הצגת שדה מספר הטלפון החדש מהמיגרציה */}
                        <div style={{ fontSize: '0.8rem', color: '#a5d8ff', marginTop: '4px' }}>
                          📞 {user.phone || 'No Phone (Pre-Constraint)'}
                        </div>
                      </div>
                    </div>

                    <div className="friends-section">
                      <div className="friends-title-container">
                        <span className="friends-title">Connections</span>
                        <span className="friends-count">
                          {user.friends.length} {user.friends.length === 1 ? 'friend' : 'friends'}
                        </span>
                      </div>

                      {user.friends.length > 0 ? (
                        <ul className="friends-list">
                          {user.friends.map((friendName, idx) => (
                            <li key={`${user.email}-friend-${idx}`} className="friend-tag">
                              <span className="friend-tag-bullet"></span>
                              {friendName}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="no-friends">No graph connections found.</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </main>
        </>
      )}

      {/* Developer Sandbox Instructions Panel */}
      <footer className="dev-console glass-panel">
        <h2 className="dev-console-header">
          <span>🛠️</span> Sandbox Control Center
        </h2>
        <div className="dev-instructions">
          <div>
            <h4 style={{ color: 'var(--text-main)', marginBottom: '0.25rem' }}>1. Database Migrations CLI</h4>
            <p>Run migrations to enforce uniqueness constraint and seed test data:</p>
            <div className="cmd-block">
              neo4j-migrations apply
            </div>
          </div>
          <div>
            <h4 style={{ color: 'var(--text-main)', marginBottom: '0.25rem' }}>2. Start Python FastAPI</h4>
            <p>Activate virtualenv, install dependencies, and boot API server:</p>
            <div className="cmd-block">
              uvicorn backend.src.main:app --reload
            </div>
          </div>
          <div>
            <h4 style={{ color: 'var(--text-main)', marginBottom: '0.25rem' }}>3. Start React Frontend</h4>
            <p>Runs the Vite local hot-reloading development server:</p>
            <div className="cmd-block">
              npm run dev
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;