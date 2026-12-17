import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
// Три локальных шрифта разделяют текст, крупные заголовки и технические подписи.
import '@fontsource-variable/manrope';
import '@fontsource-variable/space-grotesk';
import '@fontsource/ibm-plex-mono/400.css';
import './styles/global.css';
import { installTapFeedback } from './utils/tap-feedback.js';

installTapFeedback();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
