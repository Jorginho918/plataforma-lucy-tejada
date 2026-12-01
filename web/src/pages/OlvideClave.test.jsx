import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import OlvideClave from './OlvideClave.jsx';
import Login from './Login.jsx';
import { AuthProvider } from '../auth/AuthContext.jsx';

describe('Olvidé mi contraseña', () => {
  it('explica a quién acudir, menciona la clave temporal y permite volver al inicio de sesión', () => {
    render(<MemoryRouter><OlvideClave /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: /olvidaste tu contraseña/i })).toBeInTheDocument();
    expect(screen.getByText(/comunícate con el personal administrativo/i)).toBeInTheDocument();
    expect(screen.getByText(/comunícate con el administrador del sistema/i)).toBeInTheDocument();
    expect(screen.getByText(/clave temporal/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /volver a iniciar sesión/i })).toHaveAttribute('href', '/login');
  });

  it('el inicio de sesión enlaza a la pantalla de recuperación', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes><Route path="/login" element={<Login />} /></Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /olvidaste tu contraseña/i })).toHaveAttribute('href', '/olvide-clave');
  });
});
