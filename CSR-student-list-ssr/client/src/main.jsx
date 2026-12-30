import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
const data = JSON.parse(document.getElementById('ssr-data').textContent);
hydrateRoot(document.getElementById('root'), <StrictMode><App initialPath={data.path || window.location.pathname} initialStudents={data.students || []} /></StrictMode>);
