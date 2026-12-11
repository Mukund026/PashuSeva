export function createSheepService(api) {
  return {
    getSheepById: (id) => api.get(`/api/sheep/${id}`).then((r) => r.data),
    getHerderSheep: () => api.get('/api/herder/sheep').then((r) => r.data),
    addSheep: (payload) => api.post('/api/herder/add-sheep', payload).then((r) => r.data),

    grantAccess: (payload) =>
      api.post('/api/herder/grant-access', payload).then((r) => r.data),

    grantAnimalAccess: (payload) =>
      api.post('/api/herder/grant-access', payload).then((r) => r.data),

    getVetSharedSheep: () => api.get('/api/vet/sheep').then((r) => r.data),
    updateSheep: (id, payload) => api.put(`/api/vet/update-sheep/${id}`, payload).then((r) => r.data)
  };
}