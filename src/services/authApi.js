export function getSavedToken() {
  return localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
}
