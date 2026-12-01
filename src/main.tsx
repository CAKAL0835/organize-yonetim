import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Telefonda klavye açılınca yazılan alanı görünür tut
document.addEventListener('focusin', (e) => {
  const t = e.target as HTMLElement | null;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) {
    window.setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
