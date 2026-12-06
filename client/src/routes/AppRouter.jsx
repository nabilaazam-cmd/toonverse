import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import AppLayout from '../components/layout/AppLayout.jsx';
import HomePlaceholder from '../features/discover/HomePlaceholder.jsx';
import CanvasSpike from '../features/canvas/spike/CanvasSpike.jsx';
import RegisterPage from '../features/auth/RegisterPage.jsx';
import LoginPage from '../features/auth/LoginPage.jsx';
import ProfilePage from '../features/profile/ProfilePage.jsx';
import DashboardPage from '../features/dashboard/DashboardPage.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import AdminRoute from './AdminRoute.jsx';

// A temporary page for a route whose real screen comes in a later task (Task 3.25).
function Placeholder({ heading, message }) {
  return (
    <main className="flex min-h-[50vh] flex-col items-center justify-center bg-paper px-4 text-center text-ink">
      <h1 className="text-3xl font-bold">{heading}</h1>
      <p className="mt-4 text-lg">{message}</p>
    </main>
  );
}

// The list of pages in the app: each entry links an address to the screen it shows.
// This is a "data router" (createBrowserRouter), which React Router's blocker needs
// for the unsaved-work warning in task 8.12.
const router = createBrowserRouter([
  {
    // Every page is shown inside AppLayout (the header, task 3.22). Add new routes inside children.
    // Private pages go inside ProtectedRoute (logged-in users only, task 3.25), and admin pages
    // inside ProtectedRoute and then AdminRoute (admins only).
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePlaceholder /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/login', element: <LoginPage /> },
      // Temporary developer page for the task 6.1 drawing spike; removed when the real editor exists.
      { path: '/dev/canvas-spike', element: <CanvasSpike /> },
      {
        // Logged-in users only: everyone else is sent to /login?next=...
        // The placeholders are replaced by the real pages in later tasks.
        element: <ProtectedRoute />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          // Targets of the dashboard's card links (Task 088), until their real pages exist.
          {
            path: '/series/:id',
            element: <Placeholder heading="Series" message="Coming soon (Task 090)" />,
          },
          {
            path: '/episodes/:id/notes',
            element: <Placeholder heading="Episode notes" message="Coming soon (Task 093)" />,
          },
          { path: '/profile', element: <ProfilePage /> },
          {
            // Admins only: other logged-in users see the 403 page.
            element: <AdminRoute />,
            children: [
              {
                path: '/admin',
                element: <Placeholder heading="Admin" message="Coming soon (Task 229)" />,
              },
            ],
          },
        ],
      },
    ],
  },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}
