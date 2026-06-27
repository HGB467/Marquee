'use client';

import { UserProvider, useUser } from '../context/UserContext';
import AuthModal from '../components/AuthModal';

function AuthGate({ children }) {
  const { user, ready } = useUser();

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#0e0e11] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-yellow-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <AuthModal />;
  }

  return children;
}

export default function ClientLayout({ children }) {
  return (
    <UserProvider>
      <AuthGate>{children}</AuthGate>
    </UserProvider>
  );
}
