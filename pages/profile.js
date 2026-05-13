import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import jsPDF from 'jspdf';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editing, setEditing] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    mobile_number: '',
    city: '',
    profile_picture: null,
  });
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    if (!token || !role) {
      setError('Please login to view your profile');
      console.error('No token or role in localStorage');
      setTimeout(() => router.push('/login'), 1000);
      return;
    }

    const fetchProfile = async () => {
      try {
        const res = await fetch('/api/profile', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok) {
          setUser(data);
          console.log('Profile fetched:', data);
          setFormData({
            first_name: data.first_name,
            last_name: data.last_name,
            mobile_number: data.mobile_number,
            city: data.city,
            profile_picture: null,
          });
        } else {
          setError(data.message || 'Failed to fetch profile');
          console.error('Profile fetch error:', data.message);
          localStorage.removeItem('token');
          localStorage.removeItem('role');
          localStorage.removeItem('vu_id');
          setTimeout(() => router.push('/login'), 1000);
        }
      } catch (err) {
        console.error('Profile fetch error:', err.message);
        setError('Failed to fetch profile: ' + err.message);
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('vu_id');
        setTimeout(() => router.push('/login'), 1000);
      }
    };

    fetchProfile();
  }, [router]);

  const handleDeleteAccount = async () => {
    if (!confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/delete-account', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(data.message);
        console.log('Account deletion successful');
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('vu_id');
        setTimeout(() => router.push('/login'), 1000);
      } else {
        setError(data.message || 'Failed to delete account');
        console.error('Account deletion error:', data.message);
      }
    } catch (err) {
      console.error('Delete account fetch error:', err.message);
      setError('Failed to delete account: ' + err.message);
    }
  };

  const handleDownloadPDF = async () => {
    if (!user) return;

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('User Profile - Mobile Bio Lab', 105, 20, { align: 'center' });
    doc.setFontSize(12);

    let yOffset = 40;
    if (user.profile_picture) {
      try {
        const response = await fetch(user.profile_picture);
        const blob = await response.blob();
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = () => {
          const base64Image = reader.result;
          doc.addImage(base64Image, 'JPEG', 80, yOffset, 50, 50);
          yOffset += 60;
          addProfileText(doc, yOffset);
          doc.save(`profile_${user.vu_id}.pdf`);
          console.log('PDF downloaded:', { vu_id: user.vu_id });
        };
      } catch (err) {
        console.error('Image fetch error for PDF:', err.message);
        addProfileText(doc, yOffset);
        doc.save(`profile_${user.vu_id}.pdf`);
        console.log('PDF downloaded without image:', { vu_id: user.vu_id });
      }
    } else {
      addProfileText(doc, yOffset);
      doc.save(`profile_${user.vu_id}.pdf`);
      console.log('PDF downloaded without image:', { vu_id: user.vu_id });
    }
  };

  const addProfileText = (doc, yOffset) => {
    doc.text(`First Name: ${user.first_name}`, 20, yOffset);
    doc.text(`Last Name: ${user.last_name}`, 20, yOffset + 10);
    doc.text(`VU ID: ${user.vu_id}`, 20, yOffset + 20);
    doc.text(`Email: ${user.vu_email}`, 20, yOffset + 30);
    doc.text(`Mobile: ${user.mobile_number}`, 20, yOffset + 40);
    doc.text(`Role: ${user.role}`, 20, yOffset + 50);
    doc.text(`City: ${user.city}`, 20, yOffset + 60);
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const data = new FormData();
    data.append('first_name', formData.first_name);
    data.append('last_name', formData.last_name);
    data.append('mobile_number', formData.mobile_number);
    data.append('city', formData.city);
    if (formData.profile_picture) data.append('profile_picture', formData.profile_picture);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/update-profile', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: data,
      });

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await res.text();
        console.error('Non-JSON response:', text);
        setError(`Failed to update profile: Server returned an invalid response (${res.status})`);
        return;
      }

      const result = await res.json();
      if (res.ok) {
        setSuccess('Profile updated successfully');
        setUser({ ...user, ...result });
        setEditing(false);
        setTimeout(() => setSuccess(''), 5000);
      } else {
        setError(result.message || 'Failed to update profile');
      }
    } catch (err) {
      console.error('Update profile fetch error:', err.message);
      setError('Failed to update profile: ' + err.message);
    }
  };

  const handleFileChange = (e) => {
    setFormData({ ...formData, profile_picture: e.target.files[0] });
  };

  const fetchAvailableSlots = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/available-slots', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setSlots(data.slots || []);
        console.log('Available slots fetched:', data.slots);
      } else {
        setError(data.message || 'Failed to fetch available slots');
        console.error('Slots fetch error:', data.message);
      }
    } catch (err) {
      console.error('Slots fetch error:', err.message);
      setError('Failed to fetch available slots: ' + err.message);
    }
  };

  const handleReserveSlot = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!selectedDate || !selectedSlot) {
      setError('Please select a date and time slot');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/reserve-slot', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ date: selectedDate, slot: selectedSlot }),
      });

      const result = await res.json();
      if (res.ok) {
        setSuccess('Slot reserved successfully! You can now access the Mobile Bio Lab.');
        setReserving(false);
        setSelectedDate('');
        setSelectedSlot('');
        setTimeout(() => setSuccess(''), 5000);
      } else {
        setError(result.message || 'Failed to reserve slot');
      }
    } catch (err) {
      console.error('Reserve slot error:', err.message);
      setError('Failed to reserve slot: ' + err.message);
    }
  };

  const openReservationModal = () => {
    setReserving(true);
    fetchAvailableSlots();
  };

  if (error) {
    return (
      <div className="card">
        <p className="error-message">{error}</p>
      </div>
    );
  }

  if (!user) {
    return <div className="card">Loading...</div>;
  }

  return (
    <div className="card">
      <h1 className="title">User Profile</h1>
      {success && <p className="success-message">{success}</p>}
      {user.profile_picture && (
        <img src={user.profile_picture} alt="Profile Picture" className="profilePic" />
      )}
      <div className="profileInfo">
        <p><strong>First Name:</strong> {user.first_name}</p>
        <p><strong>Last Name:</strong> {user.last_name}</p>
        <p><strong>VU ID:</strong> {user.vu_id}</p>
        <p><strong>Email:</strong> {user.vu_email}</p>
        <p><strong>Mobile:</strong> {user.mobile_number}</p>
        <p><strong>Role:</strong> {user.role}</p>
        <p><strong>City:</strong> {user.city}</p>
      </div>
      <div className="profile-actions">
        <button className="button editButton" onClick={() => setEditing(true)}>
          <i className="fas fa-edit"></i> Edit Profile
        </button>
        <button className="button exportButton" onClick={handleDownloadPDF}>
          <i className="fas fa-file-pdf"></i> Download PDF
        </button>
        <button className="button reserveButton" onClick={openReservationModal}>
          <i className="fas fa-calendar-check"></i> Reserve Slot
        </button>
        <button className="button deleteButton" onClick={handleDeleteAccount}>
          <i className="fas fa-trash"></i> Delete Account
        </button>
        <button
          className="button logout-button"
          onClick={() => {
            localStorage.removeItem('token');
            localStorage.removeItem('role');
            localStorage.removeItem('vu_id');
            router.push('/login');
          }}
        >
          <i className="fas fa-sign-out-alt"></i> Logout
        </button>
      </div>

      {editing && (
        <div className="modal">
          <div className="modal-content">
            <h2 className="title">Edit Profile</h2>
            <form onSubmit={handleUpdateProfile} className="editForm">
              <div className="form-group">
                <label htmlFor="first_name">First Name</label>
                <input
                  type="text"
                  id="first_name"
                  className="input"
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="last_name">Last Name</label>
                <input
                  type="text"
                  id="last_name"
                  className="input"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="mobile_number">Mobile Number</label>
                <input
                  type="text"
                  id="mobile_number"
                  className="input"
                  value={formData.mobile_number}
                  onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="city">City</label>
                <input
                  type="text"
                  id="city"
                  className="input"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="profile_picture">Profile Picture</label>
                <input
                  type="file"
                  id="profile_picture"
                  className="input"
                  accept="image/*"
                  onChange={handleFileChange}
                />
              </div>
              <div className="modal-buttons">
                <button type="submit" className="button">
                  <i className="fas fa-save"></i> Update
                </button>
                <button type="button" className="button cancel-button" onClick={() => setEditing(false)}>
                  <i className="fas fa-times"></i> Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reserving && (
        <div className="modal">
          <div className="modal-content">
            <h2 className="title">Reserve Mobile Bio Lab Slot</h2>
            <form onSubmit={handleReserveSlot} className="editForm">
              <div className="form-group">
                <label htmlFor="reservation_date">Select Date</label>
                <input
                  type="date"
                  id="reservation_date"
                  className="input"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="reservation_slot">Select Time Slot</label>
                <select
                  id="reservation_slot"
                  className="input"
                  value={selectedSlot}
                  onChange={(e) => setSelectedSlot(e.target.value)}
                  required
                >
                  <option value="">Select a slot</option>
                  {slots.map((slot, index) => (
                    <option key={index} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
              <div className="modal-buttons">
                <button type="submit" className="button">
                  <i className="fas fa-save"></i> Reserve
                </button>
                <button type="button" className="button cancel-button" onClick={() => setReserving(false)}>
                  <i className="fas fa-times"></i> Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx>{`
        .card {
          max-width: 400px;
          margin: 40px auto;
          padding: 24px;
          background: #ffffff;
          border-radius: 12px;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
          font-family: 'Inter', sans-serif;
          animation: fadeIn 0.5s ease-out;
          text-align: center;
        }

        .title {
          font-size: 1.8rem;
          font-weight: 700;
          color: #1e3a8a;
          margin-bottom: 24px;
          text-align: center;
        }

        .error-message {
          color: #dc2626;
          font-size: 1rem;
          margin-bottom: 16px;
        }

        .success-message {
          color: #10b981;
          font-size: 1rem;
          margin-bottom: 16px;
        }

        .profilePic {
          width: 100px;
          height: 100px;
          border-radius: 50%;
          display: block;
          margin: 0 auto 16px;
          object-fit: cover;
          border: 2px solid #d1d5db;
          transition: transform 0.3s;
        }

        .profilePic:hover {
          transform: scale(1.05);
        }

        .profileInfo {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-bottom: 24px;
          text-align: left;
        }

        .profileInfo p {
          font-size: 1rem;
          color: #1e3a8a;
        }

        .profileInfo p strong {
          color: #111827;
          font-weight: 600;
        }

        .profile-actions {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .button {
          padding: 12px;
          font-size: 1rem;
          font-weight: 500;
          background: #1e40af;
          color: #ffffff;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          transition: background 0.3s, transform 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }

        .button:hover {
          background: #1e3a8a;
          transform: translateY(-2px);
        }

        .editButton {
          background: #3b82f6;
        }

        .editButton:hover {
          background: #2563eb;
        }

        .exportButton {
          background: #10b981;
        }

        .exportButton:hover {
          background: #059669;
        }

        .reserveButton {
          background: #8b5cf6;
        }

        .reserveButton:hover {
          background: #7c3aed;
        }

        .deleteButton {
          background: #dc2626;
        }

        .deleteButton:hover {
          background: #b91c1c;
        }

        .logout-button {
          background: #6b7280;
        }

        .logout-button:hover {
          background: #4b5563;
        }

        .modal {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 1000;
        }

        .modal-content {
          background: #ffffff;
          padding: 24px;
          border-radius: 12px;
          max-width: 400px;
          width: 90%;
          max-height: 80vh;
          overflow-y: auto;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
          animation: slideIn 0.3s ease-out;
        }

        .editForm {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .form-group {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .form-group label {
          font-size: 1rem;
          font-weight: 500;
          color: #1e3a8a;
        }

        .input {
          padding: 12px;
          font-size: 1rem;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          background: #f9fafb;
          transition: border-color 0.3s, box-shadow 0.3s;
        }

        .input:focus {
          outline: none;
          border-color: #10b981;
          box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.1);
        }

        .modal-buttons {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
        }

        .cancel-button {
          background: #6b7280;
        }

        .cancel-button:hover {
          background: #4b5563;
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes slideIn {
          from { transform: translateY(-20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }

        @media (max-width: 600px) {
          .card {
            margin: 20px 12px;
            padding: 16px;
          }

          .title {
            font-size: 1.6rem;
          }

          .profilePic {
            width: 80px;
            height: 80px;
          }

          .profileInfo p {
            font-size: 0.95rem;
          }

          .button {
            font-size: 0.95rem;
            padding: 10px;
          }

          .modal-content {
            padding: 16px;
          }
        }
      `}</style>
    </div>
  );
}