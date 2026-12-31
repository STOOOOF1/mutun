import { createRoot } from 'react-dom/client';
import './styles.css';
import { AppProvider } from './store';
import { App } from './App';

const root = createRoot(document.getElementById('root')!);
root.render(<AppProvider><App /></AppProvider>);

// العمل دون اتصال (PWA): يُسجَّل فقط عند الاستضافة المستقلة (مثل Netlify)، لا داخل إطار.
declare const __PWA__: boolean;
if (__PWA__ && 'serviceWorker' in navigator && window.self === window.top && location.protocol === 'https:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* اختياري */ }); });
}
