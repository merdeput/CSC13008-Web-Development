import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
const data = window.__SSR_DATA__ || {};
hydrateRoot(document.getElementById('root'), <StrictMode><App initialPath={data.path || window.location.pathname} initialStudents={data.students || []} /></StrictMode>);
