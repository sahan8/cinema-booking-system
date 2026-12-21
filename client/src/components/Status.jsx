// Small shared pieces for loading, error and empty states
export function Loading({ text = 'Loading...' }) {
  return <p className="muted center" role="status">{text}</p>;
}

export function ErrorMessage({ message }) {
  return <p className="alert" role="alert">{message}</p>;
}
