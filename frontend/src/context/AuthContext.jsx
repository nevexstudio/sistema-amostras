import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { getMsalInstance, loginRequest } from '../auth/msalConfig';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (token && userData) {
      setUser(JSON.parse(userData));
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    }
    setLoading(false);
  }, []);

  const login = async (email, senha) => {
    const { data } = await api.post('/auth/login', { email, senha });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.usuario));
    api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
    setUser(data.usuario);
    return data;
  };

  const loginMicrosoft = async () => {
    const msal = await getMsalInstance();
    const result = await msal.loginPopup(loginRequest);
    const { data } = await api.post('/auth/microsoft', { idToken: result.idToken });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.usuario));
    api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
    setUser(data.usuario);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    delete api.defaults.headers.common['Authorization'];
    setUser(null);
  };

  const updateUser = (updates) => {
    setUser(prev => {
      const updated = { ...prev, ...updates };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <AuthContext.Provider value={{ user, login, loginMicrosoft, logout, updateUser, loading, isAdmin: user?.perfil === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
