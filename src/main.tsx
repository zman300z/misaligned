import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './styles/fonts.css';
import './styles/tokens.css';
import './styles/global.css';
import './styles/screens.css';
import './styles/map.css';
import './styles/evolution.css';
import './styles/response.css';
import './styles/content.css';
import './styles/brand.css';
import './styles/eerie.css';
import './styles/stages.css';
import './styles/press.css';
import './styles/story.css';
import { App } from './ui/App';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element in index.html');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
