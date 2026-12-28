import { NavLink, Outlet } from 'react-router-dom';

export default function AdminLayout() {
  return (
    <section>
      <h1>Admin</h1>
      <nav className="tabs" aria-label="Admin sections">
        <NavLink to="/admin/showtimes">Showtimes</NavLink>
        <NavLink to="/admin/movies">Movies</NavLink>
        <NavLink to="/admin/halls">Halls</NavLink>
        <NavLink to="/admin/tickets">Ticket check</NavLink>
        <NavLink to="/admin/users">Users</NavLink>
      </nav>
      <Outlet />
    </section>
  );
}
