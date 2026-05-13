import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';

export default function Activate() {
  const [state, setState] = useState({ message: '', type: 'loading' }); 
  const [isMounted, setIsMounted] = useState(false); 
  const router = useRouter();
  const { token, id } = router.query;

  useEffect(() => {
    setIsMounted(true);

    setState({ message: 'Activating account, please wait', type: 'loading' });

    const activateAccount = async () => {
      if (!token || !id) {
        setState({ message: 'Activating account, please wait', type: 'error' });
        return;
      }

      try {
        const res = await fetch(`/api/activate?token=${encodeURIComponent(token)}&id=${encodeURIComponent(id)}`);
        const data = await res.json();
        if (res.ok) {
          setState({ message: 'Account verified, please wait for admin approval', type: 'success' });
          console.log('Activation response:', data);
          setTimeout(() => router.push('/login'), 2000);
        } else {
          setState({ message: data.message, type: 'error' });
          console.log('Activation response:', data);
        }
      } catch (error) {
        console.error('Activation fetch error:', error.message);
        setState({ message: 'Failed to activate account: ' + error.message, type: 'error' });
      }
    };
    const timer = setTimeout(() => {
      activateAccount();
    }, 100);

    return () => clearTimeout(timer);
  }, [token, id, router]);

  if (!isMounted) {
    return null; 
  }

  return (
    <div className="activate-container">
      <h1>Account Activation</h1>
      <p className={`${state.type}-message`}>{state.message}</p>
      <style jsx>{`
        .activate-container {
          max-width: 500px;
          margin: 40px auto;
          padding: 20px;
          background-color: #f9f9f9;
          border-radius: 8px;
          box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
          text-align: center;
          font-family: Arial, sans-serif;
        }
        h1 {
          color: #333;
          margin-bottom: 20px;
          font-size: 24px;
        }
        .loading-message {
          color: #555;
          font-size: 16px;
          margin-bottom: 15px;
        }
        .success-message {
          color: #388e3c;
          font-size: 16px;
          margin-bottom: 15px;
        }
        .error-message {
          color: #d32f2f;
          font-size: 16px;
          margin-bottom: 15px;
        }
        @media (max-width: 600px) {
          .activate-container {
            margin: 20px;
            padding: 15px;
          }
          h1 {
            font-size: 20px;
          }
          .loading-message,
          .success-message,
          .error-message {
            font-size: 14px;
          }
        }
      `}</style>
    </div>
  );
}