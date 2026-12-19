// Checks the sign-up form before it is sent, so simple mistakes are caught
// instantly. The server still checks everything again.
export function validateRegistration({ name, email, password, confirm }) {
  if (!name.trim()) return 'Please enter your name';
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Please enter a valid email address';
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (password !== confirm) return 'Passwords do not match';
  return '';
}
