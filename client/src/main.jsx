import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './components/ui/Toast.jsx';
import AppRouter from './routes/AppRouter.jsx';
import './styles/index.css';

// Start React inside the <div id="root"> element in index.html.
// ToastProvider wraps everything, so any component can call useToast(), and a toast stays on
// screen when the page changes (for example after deleting a series, Task 4.15).
// AuthProvider wraps every page, so any component can call useAuth().
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
);
