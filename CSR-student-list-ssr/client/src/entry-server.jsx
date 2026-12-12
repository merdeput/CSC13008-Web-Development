import { renderToString } from 'react-dom/server';
import App from './App';
export function render(url, students) {
  return renderToString(<App initialPath={url} initialStudents={students} />);
}
