import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import AppLayout from '../components/layout/AppLayout.jsx';
import HomePlaceholder from '../features/discover/HomePlaceholder.jsx';
import CanvasSpike from '../features/canvas/spike/CanvasSpike.jsx';
import RegisterPage from '../features/auth/RegisterPage.jsx';
import LoginPage from '../features/auth/LoginPage.jsx';

// The list of pages in the app: each entry links an address to the screen it shows.
// This is a "data router" (createBrowserRouter), which React Router's blocker needs
// for the unsaved-work warning in task 8.12.
const router = createBrowserRouter([
  {
    // Every page is shown inside AppLayout (the header, task 3.22).
    // Add new routes inside children, including the task 3.25 (Task 073) routes
    // /login, /register, /dashboard, /profile and /admin.
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePlaceholder /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/login', element: <LoginPage /> },
      // Temporary developer page for the task 6.1 drawing spike; removed when the real editor exists.
      { path: '/dev/canvas-spike', element: <CanvasSpike /> },
    ],
  },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}
