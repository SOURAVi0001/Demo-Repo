import { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [topic, setTopic] = useState('');
  const [threadId, setThreadId] = useState('session-1');
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(''); // 'joke' | 'explanation' | ''
  const [currentResult, setCurrentResult] = useState(null); // {joke: '', explanation: ''}
  const [history, setHistory] = useState([]);
  const [threads, setThreads] = useState(['session-1', 'session-2', 'session-3']);
  const [newThreadInput, setNewThreadInput] = useState('');

  // Fetch history for the active thread
  const fetchHistory = async (id) => {
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/history/${id}`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data.history || []);
      }
    } catch (err) {
      console.error("Failed to fetch history:", err);
    }
  };

  useEffect(() => {
    fetchHistory(threadId);
  }, [threadId]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setLoading(true);
    setCurrentResult(null);
    setStage('Generating custom joke...');

    try {
      // Step 1: Request joke and explanation generation
      const res = await fetch('http://127.0.0.1:8000/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, thread_id: threadId }),
      });

      if (!res.ok) throw new Error("API error");

      const data = await res.json();
      
      // Simulate workflow transitions
      setStage('Formulating explanation...');
      setTimeout(() => {
        setCurrentResult(data);
        setStage('');
        setLoading(false);
        setTopic('');
        fetchHistory(threadId); // Refresh history
      }, 1000);

    } catch (err) {
      console.error(err);
      setStage('Error occurred. Try again.');
      setLoading(false);
    }
  };

  const createThread = () => {
    if (!newThreadInput.trim()) return;
    const cleanId = newThreadInput.trim().toLowerCase().replace(/\s+/g, '-');
    if (!threads.includes(cleanId)) {
      setThreads([...threads, cleanId]);
    }
    setThreadId(cleanId);
    setNewThreadInput('');
  };

  return (
    <div className="app-container">
      {/* Sidebar for Thread History */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="logo-icon">🤖</span>
          <h2>LangGraph Bot</h2>
        </div>

        <div className="thread-section">
          <h3>Active Threads</h3>
          <div className="thread-list">
            {threads.map((id) => (
              <button
                key={id}
                onClick={() => {
                  setThreadId(id);
                  setCurrentResult(null);
                }}
                className={`thread-item ${threadId === id ? 'active' : ''}`}
              >
                <span className="hash">#</span> {id}
              </button>
            ))}
          </div>
        </div>

        <div className="new-thread-form">
          <input
            type="text"
            placeholder="New thread name..."
            value={newThreadInput}
            onChange={(e) => setNewThreadInput(e.target.value)}
          />
          <button onClick={createThread}>Create</button>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="main-content">
        <header className="main-header">
          <div className="header-info">
            <h1>Joke Generator & Explainer</h1>
            <p>Powered by LangGraph Checkpointer & Gemini 3.5 Flash</p>
          </div>
          <div className="active-badge">
            <span className="dot"></span>
            Thread: {threadId}
          </div>
        </header>

        <div className="workspace-body">
          {/* Generation Form */}
          <form className="topic-form" onSubmit={handleGenerate}>
            <div className="input-group">
              <input
                type="text"
                placeholder="Enter a topic (e.g., Programming, Cats, Coffee)..."
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                disabled={loading}
              />
              <button type="submit" disabled={loading || !topic.trim()}>
                {loading ? 'Processing...' : 'Generate Joke'}
              </button>
            </div>
          </form>

          {/* Current State / Loading / Results Display */}
          <div className="display-area">
            {loading && (
              <div className="loading-card">
                <div className="spinner"></div>
                <p className="loading-stage">{stage}</p>
              </div>
            )}

            {currentResult && !loading && (
              <div className="result-container fade-in">
                <div className="glass-card joke-card">
                  <div className="card-header">
                    <span className="emoji">⚡</span>
                    <h3>The Joke</h3>
                  </div>
                  <p className="card-body">{currentResult.joke}</p>
                </div>

                <div className="glass-card explanation-card">
                  <div className="card-header">
                    <span className="emoji">💡</span>
                    <h3>The Explanation</h3>
                  </div>
                  <p className="card-body">{currentResult.explanation}</p>
                </div>
              </div>
            )}

            {!currentResult && !loading && (
              <div className="empty-state">
                <div className="empty-icon">🎭</div>
                <h3>Start the Graph</h3>
                <p>Provide a topic above to generate a joke and get its analysis via LangGraph.</p>
              </div>
            )}
          </div>

          {/* History List */}
          <div className="history-section">
            <h2>History in this thread</h2>
            {history.length === 0 ? (
              <p className="no-history">No jokes generated in this thread yet.</p>
            ) : (
              <div className="history-grid">
                {history.map((item, idx) => (
                  <div key={idx} className="history-card">
                    <span className="history-tag">#{item.topic}</span>
                    <p className="history-joke">"{item.joke}"</p>
                    <details className="history-details">
                      <summary>View Explanation</summary>
                      <p className="history-explanation">{item.explanation}</p>
                    </details>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
