import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MovieDetailsPage from './pages/MovieDetailsPage';
import SeatSelectionPage from './pages/SeatSelectionPage';
import CheckoutPage from './pages/CheckoutPage';
import MyBookingsPage from './pages/MyBookingsPage';
import BookingPage from './pages/BookingPage';
import AdminLayout from './pages/admin/AdminLayout';
import AdminShowtimesPage from './pages/admin/AdminShowtimesPage';
import AdminMoviesPage from './pages/admin/AdminMoviesPage';
import AdminHallsPage from './pages/admin/AdminHallsPage';
import TicketCheckPage from './pages/admin/TicketCheckPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import NotFoundPage from './pages/NotFoundPage';
import './App.css';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="movies/:id" element={<MovieDetailsPage />} />
        <Route path="showtimes/:id" element={<SeatSelectionPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="bookings" element={<MyBookingsPage />} />
          <Route path="bookings/:id" element={<BookingPage />} />
          <Route path="showtimes/:id/checkout" element={<CheckoutPage />} />
        </Route>

        <Route element={<ProtectedRoute adminOnly />}>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="showtimes" replace />} />
            <Route path="showtimes" element={<AdminShowtimesPage />} />
            <Route path="movies" element={<AdminMoviesPage />} />
            <Route path="halls" element={<AdminHallsPage />} />
            <Route path="tickets" element={<TicketCheckPage />} />
            <Route path="users" element={<AdminUsersPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
