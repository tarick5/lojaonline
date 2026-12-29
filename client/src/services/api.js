// Este módulo centraliza todas as chamadas HTTP feitas pelo frontend.
// O token guardado no navegador é enviado automaticamente nas rotas privadas.
export async function api(path, options = {}) {
  const token = localStorage.getItem('artcoimbra-token');
  const isFormData = options.body instanceof FormData;
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Erro de comunicação.');
  return data;
}
