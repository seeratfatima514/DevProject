import React, { createContext, useState, useEffect } from 'react';

export const AuthContext = createContext();

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedUser = localStorage.getItem('user');
      const storedUsers = JSON.parse(localStorage.getItem('users')) || [];
      setUsers(storedUsers);
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
      setIsLoading(false);
    }
  }, []);

  const updateLocalUsers = (updatedUsers) => {
    localStorage.setItem('users', JSON.stringify(updatedUsers));
    setUsers(updatedUsers);
  };

  const register = (userData) => {
    const existingUsers = JSON.parse(localStorage.getItem('users')) || [];
    const userExists = existingUsers.some((u) => u.email === userData.email || u.vuId === userData.vuId);
    if (userExists) {
      alert('User already exists!');
      return false;
    }
    const newUser = { ...userData, status: 'pending' };
    const updatedUsers = [...existingUsers, newUser];
    updateLocalUsers(updatedUsers);
    return true;
  };

  const login = (email, password) => {
    const existingUsers = JSON.parse(localStorage.getItem('users')) || [];
    const foundUser = existingUsers.find((u) => u.email === email && u.password === password);
    if (foundUser) {
      if (foundUser.status !== 'active') {
        alert('Account not activated!');
        return false;
      }
      localStorage.setItem('user', JSON.stringify(foundUser));
      setUser(foundUser);
      return true;
    }
    alert('Invalid credentials!');
    return false;
  };

  const logout = () => {
    localStorage.removeItem('user');
    setUser(null);
  };

  const approveUser = (vuId) => {
    const updatedUsers = users.map((u) =>
      u.vuId === vuId ? { ...u, status: 'approved' } : u
    );
    updateLocalUsers(updatedUsers);
    const activationLink = `http://localhost:3000/activate?vuid=${vuId}`;
    console.log(`Activation email sent: Click here to Active Now ${vuId}. Link: ${activationLink}`);
    alert(`Activation link generated for ${vuId}. Check console for link.`);
  };

  const activateUser = (vuId) => {
    const updatedUsers = users.map((u) =>
      u.vuId === vuId && u.status === 'approved' ? { ...u, status: 'active' } : u
    );
    updateLocalUsers(updatedUsers);
  };

  const updateUser = (vuId, updates) => {
    const updatedUsers = users.map((u) =>
      u.vuId === vuId ? { ...u, ...updates } : u
    );
    updateLocalUsers(updatedUsers);
    if (user && user.vuId === vuId) {
      const updatedCurrentUser = { ...user, ...updates };
      localStorage.setItem('user', JSON.stringify(updatedCurrentUser));
      setUser(updatedCurrentUser);
    }
  };

  const deleteUser = (vuId) => {
    const updatedUsers = users.filter((u) => u.vuId !== vuId);
    updateLocalUsers(updatedUsers);
    if (user && user.vuId === vuId) {
      logout();
    }
  };

  const isAdmin = user && user.role === 'Admin';

  return (
    <AuthContext.Provider value={{ user, users, isLoading, register, login, logout, approveUser, activateUser, updateUser, deleteUser, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;