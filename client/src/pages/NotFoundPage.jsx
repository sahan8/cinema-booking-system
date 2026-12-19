import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="center">
      <h1>Page not found</h1>
      <p className="muted">That page doesn&apos;t exist.</p>
      <Link to="/" className="btn">Back to movies</Link>
    </section>
  );
}
