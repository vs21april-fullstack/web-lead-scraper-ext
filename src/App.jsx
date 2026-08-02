import React, { useState, useEffect } from 'react';

function App() {
  const [leads, setLeads] = useState([]);
  const [isScraping, setIsScraping] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  // Load leads from background service on load
  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime) {
      chrome.runtime.sendMessage({ action: 'getLeads' }, (response) => {
        if (response && response.success) {
          setLeads(response.leads);
        }
      });
    } else {
      // Browser preview mock data
      setLeads([
        { name: 'John Doe (Founder)', email: 'john@startup.co', phone: '202-555-0143', link: 'https://linkedin.com/in/johndoe', source: 'LinkedIn Search', timestamp: new Date().toISOString() },
        { name: 'Jane Smith (CEO)', email: 'jane@company.com', phone: 'N/A', link: 'https://linkedin.com/in/janesmith', source: 'LinkedIn Search', timestamp: new Date().toISOString() }
      ]);
    }
  };

  // Trigger content script extraction on active page
  const handleScrapeCurrentPage = () => {
    setIsScraping(true);
    setStatusMessage('');

    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTab = tabs[0];
        if (!activeTab) {
          setIsScraping(false);
          setStatusMessage('No active tab found.');
          return;
        }

        // Send message to content script on active tab
        chrome.tabs.sendMessage(activeTab.id, { action: 'scrapePage' }, (response) => {
          if (chrome.runtime.lastError) {
            setIsScraping(false);
            setStatusMessage('Cannot scrape this page. Try reloading it.');
            return;
          }

          if (response && response.success && response.leads) {
            // Save leads to background storage
            chrome.runtime.sendMessage({ 
              action: 'saveLeads', 
              leads: response.leads 
            }, (saveResponse) => {
              setIsScraping(false);
              if (saveResponse && saveResponse.success) {
                setStatusMessage(`Success! Added ${saveResponse.count} new leads.`);
                fetchLeads(); // Reload leads list
              } else {
                setStatusMessage('Failed to save scraped leads.');
              }
            });
          } else {
            setIsScraping(false);
            setStatusMessage(response ? response.error : 'Failed to scrape page.');
          }
        });
      });
    } else {
      // Mock scrape simulation
      setTimeout(() => {
        setIsScraping(false);
        const mockNewLeads = [
          { name: 'Elon Mask (Architect)', email: 'elon@spacex.com', phone: 'N/A', link: 'https://twitter.com/elonmask', source: 'Mock Page Audit', timestamp: new Date().toISOString() }
        ];
        
        setLeads(prev => [...prev, ...mockNewLeads]);
        setStatusMessage('Success! Added 1 new mock lead.');
      }, 1000);
    }
  };

  // Export leads array to local CSV file
  const handleExportCSV = () => {
    if (leads.length === 0) return;

    const headers = ['Name', 'Email', 'Phone', 'Profile Link', 'Source Page', 'Timestamp'];
    const rows = leads.map(lead => [
      lead.name,
      lead.email,
      lead.phone,
      lead.link,
      lead.source,
      lead.timestamp
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(val => `"${(val || '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    link.setAttribute('href', url);
    link.setAttribute('download', `leads_export_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Clear memory database
  const handleClearLeads = () => {
    if (confirm('Are you sure you want to delete all scraped leads?')) {
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({ action: 'clearLeads' }, (response) => {
          if (response && response.success) {
            setLeads([]);
            setStatusMessage('Scraped records cleared.');
          }
        });
      } else {
        setLeads([]);
        setStatusMessage('Mock records cleared.');
      }
    }
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="logo-area">
          <div className="logo-icon"></div>
          <span className="logo-text">Gratify<span className="accent-text">.ai</span></span>
        </div>
        <div className="badge badge-premium">Lead Scraper</div>
      </header>

      {/* Main Dashboard */}
      <main className="app-main">
        <section className="view-section">
          
          {/* Action Trigger Card */}
          <div className="glass-card trigger-card">
            <button 
              onClick={handleScrapeCurrentPage} 
              className="btn btn-primary btn-scrape" 
              disabled={isScraping}
            >
              <span>{isScraping ? 'Extracting Page Leads...' : '✦ Extract Leads From Active Tab'}</span>
            </button>
            
            {statusMessage && (
              <div className="status-banner-mini">
                <span className="status-text">{statusMessage}</span>
              </div>
            )}
          </div>

          {/* Scraped Leads Table */}
          <div className="glass-card table-card">
            <div className="table-header">
              <h3>Scraped Leads ({leads.length})</h3>
              {leads.length > 0 && (
                <div className="table-actions">
                  <button onClick={handleExportCSV} className="btn-table-action" title="Export CSV">
                    📥 Export CSV
                  </button>
                  <button onClick={handleClearLeads} className="btn-table-action btn-table-clear" title="Clear All">
                    🗑️ Clear
                  </button>
                </div>
              )}
            </div>

            <div className="leads-table-container">
              {leads.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📊</div>
                  <p>No leads parsed yet.</p>
                  <p className="empty-sub">Open any profile list page or search engine, and click the trigger above to extract details.</p>
                </div>
              ) : (
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th>Name / Details</th>
                      <th>Email</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((lead, idx) => (
                      <tr key={idx}>
                        <td className="lead-name-col">
                          <a href={lead.link} target="_blank" rel="noopener noreferrer">
                            {lead.name}
                          </a>
                          {lead.phone !== 'N/A' && (
                            <span className="lead-phone">{lead.phone}</span>
                          )}
                        </td>
                        <td className="lead-email-col" title={lead.email}>{lead.email}</td>
                        <td className="lead-source-col" title={lead.source}>{lead.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

        </section>
      </main>

      {/* Footer */}
      <footer className="app-footer">
        <span className="footer-meta">DOM Parser Engine Ready</span>
        <span className="footer-meta">v1.0.0</span>
      </footer>
    </div>
  );
}

export default App;
