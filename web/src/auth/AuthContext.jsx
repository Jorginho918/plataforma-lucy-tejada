import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, guardarToken, leerToken } from '../api/client.js';

export const AuthContext = createContext({ usuario: null, cargando: false });

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(Boolean(leerToken()));

  const refrescar = useCallback(async () => {
    if (!leerToken()) {
      setUsuario(null);
      setCargando(false);
      return null;
    }
    try {
      const { usuario: u } = await api('/auth/yo');
      setUsuario(u);
      return u;
    } catch {
      guardarToken(null);
      setUsuario(null);
      return null;
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    refrescar();
  }, [refrescar]);

  const logout = useCallback(() => {
    guardarToken(null);
    setUsuario(null);
  }, []);

  useEffect(() => {
    window.addEventListener('lt:sesion-expirada', logout);
    return () => window.removeEventListener('lt:sesion-expirada', logout);
  }, [logout]);

  const login = useCallback(async (correo, clave) => {
    const { token, usuario: u } = await api('/auth/login', { method: 'POST', body: { correo, clave } });
    guardarToken(token);
    setUsuario(u);
    return u;
  }, []);

  const valor = useMemo(() => ({ usuario, cargando, login, logout, refrescar }), [usuario, cargando, login, logout, refrescar]);
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
