import axios from 'axios';

export function createApiClient(baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000') {
  return axios.create({ baseURL });
}
