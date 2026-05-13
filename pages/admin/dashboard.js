import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { debounce } from 'lodash';
import 'leaflet/dist/leaflet.css';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { Line, Bar, Pie } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import dynamic from 'next/dynamic';
import 'leaflet/dist/leaflet.css';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';

// Register Chart.js components
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend);

// Dynamic imports for leaflet components
const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then((mod) => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then((mod) => mod.Popup), { ssr: false });

export default function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [cities, setCities] = useState([]);
  const [roles] = useState(['Student', 'Researcher', 'Technician', 'Admin']);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [viewingUser, setViewingUser] = useState(null);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    username: '',
    vu_id: '',
    vu_email: '',
    mobile_number: '',
    role: '',
    city: '',
    profile_picture: null,
  });
  const [search, setSearch] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [sendingEmail, setSendingEmail] = useState(null);
  const [adminProfile, setAdminProfile] = useState(null);
  const [logs, setLogs] = useState([]);
  const [activity, setActivity] = useState([]);
  const [samples, setSamples] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [protocols, setProtocols] = useState([]);
  const [protocolForm, setProtocolForm] = useState({ title: '', experiment_type: '', sample_type: '', content: '' });
  const [protocolSearch, setProtocolSearch] = useState('');
  const [protocolFilterType, setProtocolFilterType] = useState('');
  const [activeSection, setActiveSection] = useState('adminProfile');
  const [sampleAttachments, setSampleAttachments] = useState([]);
  const [viewingSample, setViewingSample] = useState(null);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [chartType, setChartType] = useState('line');
  const [sampleFilterType, setSampleFilterType] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [notifications, setNotifications] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const notificationsPerPage = 50;
  const [editingProtocol, setEditingProtocol] = useState(null);   
  const [viewingProtocol, setViewingProtocol] = useState(null);  
  const router = useRouter();
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const role = typeof window !== 'undefined' ? localStorage.getItem('role') : null;

  const [overview, setOverview] = useState({
    totalUsers: 0,
    pendingUsers: 0,
    totalSamples: 0,         
    recentLogs: 0,
    recentActivities: 0,
  });
  const [filterType, setFilterType] = useState('all');
  const startEdit = (protocol) => {
  setEditingProtocol(protocol);
  setProtocolForm({
    title: protocol.title,
    experiment_type: protocol.experiment_type,
    sample_type: protocol.sample_type,
    content: protocol.content,
  });
};

useEffect(() => {
  if (typeof window === 'undefined') return;
  import('leaflet').then(L => {
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });
  });
}, []);

  const cancelEdit = () => {
  setEditingProtocol(null);
  setProtocolForm({ title: '', experiment_type: '', sample_type: '', content: '' });
};

const updateProtocol = async (e) => {
  e.preventDefault();
  if (!editingProtocol?.id) return;

  try {
    const res = await fetch('/api/admin/protocols', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id: editingProtocol.id, ...protocolForm }),
    });
    const data = await res.json();
    if (res.ok) {
      setSuccess('Protocol updated');
      setProtocols(protocols.map(p => (p.id === editingProtocol.id ? { ...p, ...protocolForm } : p)));
      cancelEdit();
    } else setError(data.message || 'Update failed');
  } catch (err) {
    setError('Update error: ' + err.message);
  }
};

const deleteProtocol = async (id) => {
  if (!confirm('Delete this protocol?')) return;
  try {
    const res = await fetch(`/api/admin/protocols?id=${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setSuccess('Protocol deleted');
      setProtocols(protocols.filter(p => p.id !== id));
    } else {
      const data = await res.json();
      setError(data.message || 'Delete failed');
    }
  } catch (err) {
    setError('Delete error: ' + err.message);
  }
};

const viewProtocol = (protocol) => {
  setViewingProtocol(protocol);
};

  const fetchOverview = async () => {
    try {
      const res = await fetch('/api/admin/overview', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (res.ok) setOverview(data);
    } catch (err) {
      console.error('Overview fetch error:', err);
    }
  };

  const fetchSystemLogs = async () => {
    try {
      const res = await fetch('/api/admin/logs', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (res.ok) setLogs(data);
    } catch (err) {
      console.error('System logs fetch error:', err);
    }
  };

  const fetchActivityHistory = async () => {
    try {
      const res = await fetch('/api/admin/activity', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (res.ok) setActivity(data);
    } catch (err) {
      console.error('Activity fetch error:', err);
    }
  };

  useEffect(() => {
    if (!token) {
      setError('Please log in');
      router.push('/login');
      return;
    }

   
    fetchActivityHistory();
    fetchSystemLogs();
    fetchOverview();
  }, [token, router, search, filterCity, filterRole, protocolSearch, protocolFilterType,
      viewingSample, sampleFilterType, dateRange]);

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  useEffect(() => {
    if (!token) {
      setError('Please log in');
      router.push('/login');
      return;
    }

    const fetchAdminProfile = async () => {
      try {
        const res = await fetch('/api/profile', { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (res.ok) {
          setAdminProfile(data);
        } else {
          setError(data.message || 'Failed to fetch profile');
        }
      } catch (err) {
        setError('Failed to fetch profile: ' + err.message);
      }
    };

    const fetchUsers = debounce(async () => {
      try {
        const query = new URLSearchParams({ search, city: filterCity, role: filterRole }).toString();
        const res = await fetch(`/api/admin/users?${query}`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (res.ok) {
          setUsers(data.filter(user => user.is_approved));
          setPendingUsers(data.filter(user => !user.is_approved));
        } else {
          setError(data.message || 'Failed to load users');
          router.push('/login');
        }
      } catch (err) {
        setError('An error occurred while fetching users');
        router.push('/login');
      }
    }, 300);

    const fetchCities = async () => {
      try {
        const res = await fetch('/api/admin/cities', { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (res.ok) {
          setCities(data);
        } else {
          setError(data.message || 'Failed to load cities');
        }
      } catch (err) {
        setError('An error occurred while fetching cities');
      }
    };

    const fetchReservations = async () => {
      try {
        const res = await fetch('/api/admin/reservations', { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (res.ok) {
          setReservations(data);
        } else {
          setError(data.message || 'Failed to load reservations');
        }
      } catch (err) {
        setError('An error occurred while fetching reservations: ' + err.message);
      }
    };

    const fetchLogs = () => {
      const mockLogs = [
        { id: 1, action: 'System backup', user_id: 'ADMIN001', timestamp: '2025-09-01T06:00:00Z' },
        { id: 2, action: 'User role updated', user_id: 'ADMIN002', timestamp: '2025-09-02T09:15:00Z' },
      ];
      setLogs(mockLogs);
    };

    const fetchActivity = () => {
      const mockActivity = [
        { id: 1, action: 'User login', user_id: 'VU001', timestamp: '2025-09-01T08:00:00Z' },
        { id: 2, action: 'Sample submitted', user_id: 'VU002', timestamp: '2025-09-02T10:30:00Z' },
      ];
      setActivity(mockActivity);
    };

    const fetchSamples = async () => {
      try {
        const query = new URLSearchParams({
          sample_type: sampleFilterType,
          start_date: dateRange.start,
          end_date: dateRange.end,
        }).toString();
        const res = await fetch(`/api/admin/samples?${query}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok) {
          setSamples(data);
          data.forEach(sample => {
            if (new Date(sample.created_at) > new Date(Date.now() - 24 * 60 * 60 * 1000)) {
              createNotification(
                sample.user_id,
                'new_sample',
                'New Sample Added',
                `A new sample (${sample.sample_id}) has been added.`
              );
            }
          });
        } else {
          setError(data.message || 'Failed to load samples');
        }
      } catch (err) {
        setError('An error occurred while fetching samples: ' + err.message);
      }
    };

    const fetchProtocols = async () => {
      try {
        const res = await fetch('/api/admin/protocols', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok) {
          const filteredProtocols = data.filter(protocol => {
            const matchesSearch = !protocolSearch || 
              protocol.title.toLowerCase().includes(protocolSearch.toLowerCase());
            const matchesType = !protocolFilterType || protocol.experiment_type === protocolFilterType;
            return matchesSearch && matchesType;
          });
          setProtocols(filteredProtocols);
        } else {
          setError(data.message || 'Failed to load protocols');
        }
      } catch (err) {
        setError('An error occurred while fetching protocols');
      }
    };

    const fetchSampleAttachments = async (sampleId) => {
      if (!sampleId || isNaN(sampleId)) {
        console.error('Invalid sample ID for fetching attachments:', sampleId);
        setError('Invalid sample ID');
        return;
      }
      try {
        const res = await fetch(`/api/admin/sample-attachments?sample_id=${sampleId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok) {
          setSampleAttachments(data);
        } else {
          setError(data.message || 'Failed to load attachments');
        }
      } catch (err) {
        console.error('Fetch attachments error:', err);
        setError('An error occurred while fetching attachments: ' + err.message);
      }
    };

    fetchAdminProfile();
    fetchUsers();
    fetchCities();
    fetchReservations();
    fetchLogs();
    fetchSamples();
    fetchProtocols();
    fetchActivity();
    fetchNotifications(1); 

    if (viewingSample) {
      fetchSampleAttachments(viewingSample.id);
    }

    return () => fetchUsers.cancel();
  }, [token, router, search, filterCity, filterRole, protocolSearch, protocolFilterType, viewingSample, sampleFilterType, dateRange]);

  useEffect(() => {
    if (activeSection === 'notifications') {
      fetchNotifications(1); // Fetch notifications when section is activated
      const interval = setInterval(() => {
        fetchNotifications(1); // Poll every 30 seconds
      }, 30000);
      return () => clearInterval(interval); 
    }
  }, [activeSection]);

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('vu_id');
    router.push('/profile');
  };

  const createNotification = async (userId, type, title, body, data = {}) => {
    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ user_id: userId, type, title, body, data }),
      });
      const result = await res.json();
      if (res.ok) {
        setNotifications(prev => [...prev, result]);
      } else {
        console.error('Failed to create notification:', result.message);
      }
    } catch (err) {
      console.error('Error creating notification:', err.message);
    }
  };

  const verifyUser = async (userId) => {
    setError('');
    setSuccess('');
    setSendingEmail(userId);
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess('Activation email sent successfully');
        const query = new URLSearchParams({ search, city: filterCity, role: filterRole }).toString();
        const resUsers = await fetch(`/api/admin/users?${query}`, { headers: { Authorization: `Bearer ${token}` } });
        const updatedData = await resUsers.json();
        if (resUsers.ok) {
          setUsers(updatedData.filter(user => user.is_approved));
          setPendingUsers(updatedData.filter(user => !user.is_approved));
        }
      } else {
        setError(data.message || 'Failed to send email');
      }
    } catch (err) {
      setError(`Failed to send email: ${err.message}`);
    } finally {
      setSendingEmail(null);
    }
  };

  const approveUser = async (userId) => {
    setError('');
    setSuccess('');
    try {
      const user = pendingUsers.find(u => u.id === userId);
      if (!user || !user.is_verified) {
        setError('Verification not confirmed, user must open the activation link');
        return;
      }
      const res = await fetch('/api/admin/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess('User approved successfully');
        const approvedUser = pendingUsers.find(user => user.id === userId);
        if (approvedUser) {
          setUsers([...users, { ...approvedUser, is_approved: true }]);
          setPendingUsers(pendingUsers.filter(user => user.id !== userId));
          createNotification(
            userId,
            'user_approved',
            'Account Approved',
            'Your account has been approved by the admin.'
          );
        }
        await fetch('/api/admin/log-view', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ userId }),
        });
      } else {
        setError(data.message || 'Failed to approve user');
      }
    } catch (err) {
      setError(`Failed to approve user: ${err.message}`);
    }
  };

  const deleteUser = async (userId) => {
    if (!confirm('Are you sure you want to delete this user?')) return;
    try {
      const res = await fetch('/api/delete-user', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess('User deleted successfully');
        setUsers(users.filter(user => user.id !== userId));
        setPendingUsers(pendingUsers.filter(user => user.id !== userId));
      } else {
        setError(data.message || 'Failed to delete user');
      }
    } catch (err) {
      setError('Failed to delete user: ' + err.message);
    }
  };

  const moderateReservation = async (reservationId, status) => {
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/admin/moderate-reservation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reservationId, status }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(`Reservation ${status} successfully`);
        const reservation = reservations.find(r => r.id === reservationId);
        setReservations(reservations.map(res => 
          res.id === reservationId ? { ...res, status } : res
        ));
        if (reservation) {
          createNotification(
            reservation.user_id,
            'reservation_update',
            `Reservation ${status}`,
            `Your reservation (ID: ${reservationId}) has been ${status}.`
          );
        }
      } else {
        setError(data.message || `Failed to ${status} reservation`);
      }
    } catch (err) {
      setError(`Failed to ${status} reservation: ${err.message}`);
    }
  };

  const startEditing = (user) => {
    setEditingUser(user.id);
    setFormData({
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      username: user.username || '',
      vu_id: user.vu_id || '',
      vu_email: user.vu_email || '',
      mobile_number: user.mobile_number || '',
      role: user.role || '',
      city: user.city || '',
      profile_picture: null,
    });
  };

  const startViewing = async (user) => {
    setViewingUser(user);
    try {
      await fetch('/api/admin/log-view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: user.id }),
      });
    } catch (err) {
      console.error('Failed to log view:', err);
    }
  };

  const cancelEditing = () => {
    setEditingUser(null);
    setFormData({
      first_name: '',
      last_name: '',
      username: '',
      vu_id: '',
      vu_email: '',
      mobile_number: '',
      role: '',
      city: '',
      profile_picture: null,
    });
  };

  const updateUser = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const data = new FormData();
    data.append('userId', editingUser);
    if (formData.first_name) data.append('first_name', formData.first_name);
    if (formData.last_name) data.append('last_name', formData.last_name);
    if (formData.username) data.append('username', formData.username);
    if (formData.vu_id) data.append('vu_id', formData.vu_id);
    if (formData.vu_email) data.append('vu_email', formData.vu_email);
    if (formData.mobile_number) data.append('mobile_number', formData.mobile_number);
    if (formData.role) data.append('role', formData.role);
    if (formData.city) data.append('city', formData.city);
    if (formData.profile_picture) data.append('profile_picture', formData.profile_picture);

    try {
      const res = await fetch('/api/admin/update-user', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: data,
      });
      const result = await res.json();
      if (res.ok) {
        setSuccess('User updated successfully');
        const query = new URLSearchParams({ search, city: filterCity, role: filterRole }).toString();
        const resUsers = await fetch(`/api/admin/users?${query}`, { headers: { Authorization: `Bearer ${token}` } });
        const updatedData = await resUsers.json();
        if (resUsers.ok) {
          setUsers(updatedData.filter(user => user.is_approved));
          setPendingUsers(updatedData.filter(user => !user.is_approved));
          createNotification(
            editingUser,
            'profile_updated',
            'Profile Updated',
            'Your profile has been updated by the admin.'
          );
        }
        cancelEditing();
      } else {
        setError(result.message || 'Failed to update user');
      }
    } catch (err) {
      setError('Failed to update user: ' + err.message);
    }
  };

  const handleFileChange = (e) => {
    setFormData({ ...formData, profile_picture: e.target.files[0] });
  };

  const handleAdminProfilePDF = async () => {
    if (!adminProfile) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Admin Profile - Mobile Bio Lab', 105, 20, { align: 'center' });
    doc.setFontSize(12);
    let yOffset = 40;
    if (adminProfile.profile_picture) {
      try {
        const response = await fetch(adminProfile.profile_picture);
        const blob = await response.blob();
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = () => {
          const base64Image = reader.result;
          doc.addImage(base64Image, 'JPEG', 80, yOffset, 50, 50);
          yOffset += 60;
          addAdminProfileText(doc, yOffset);
          doc.save(`admin_profile_${adminProfile.vu_id || 'admin'}.pdf`);
        };
      } catch (err) {
        addAdminProfileText(doc, yOffset);
        doc.save(`admin_profile_${adminProfile.vu_id || 'admin'}.pdf`);
      }
    } else {
      addAdminProfileText(doc, yOffset);
      doc.save(`admin_profile_${adminProfile.vu_id || 'admin'}.pdf`);
    }
  };

  const addAdminProfileText = (doc, yOffset) => {
    doc.text(`First Name: ${adminProfile.first_name || 'N/A'}`, 20, yOffset);
    doc.text(`Last Name: ${adminProfile.last_name || 'N/A'}`, 20, yOffset + 10);
    doc.text(`Username: ${adminProfile.username || 'N/A'}`, 20, yOffset + 20);
    doc.text(`VU ID: ${adminProfile.vu_id || 'N/A'}`, 20, yOffset + 30);
    doc.text(`Email: ${adminProfile.vu_email || 'N/A'}`, 20, yOffset + 40);
    doc.text(`Mobile: ${adminProfile.mobile_number || 'N/A'}`, 20, yOffset + 50);
    doc.text(`Role: ${adminProfile.role || 'N/A'}`, 20, yOffset + 60);
    doc.text(`City: ${adminProfile.city || 'N/A'}`, 20, yOffset + 70);
  };

  const moderateSample = (sampleId, status) => {
    setError('');
    setSuccess('');
    const updatedSamples = samples.map(sample => 
      sample.id === sampleId ? { ...sample, status } : sample
    );
    setSamples(updatedSamples);
    setSuccess(`Sample ${status} successfully`);
    const sample = samples.find(s => s.id === sampleId);
    if (sample) {
      createNotification(
        sample.user_id,
        'sample_status',
        `Sample Status Updated`,
        `Your sample (${sample.sample_id}) has been ${status}.`
      );
    }
  };

  const addProtocol = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!protocolForm.title || !protocolForm.experiment_type || !protocolForm.sample_type || !protocolForm.content) {
      setError('All fields are required');
      return;
    }
    try {
      const res = await fetch('/api/admin/protocols', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(protocolForm),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess('Protocol added successfully');
        setProtocolForm({ title: '', experiment_type: '', sample_type: '', content: '' });
        users.forEach(user => {
          if (['Student', 'Researcher', 'Technician'].includes(user.role)) {
            createNotification(
              user.id,
              'new_protocol',
              'New Protocol Added',
              `A new protocol "${protocolForm.title}" has been added.`
            );
          }
        });
      } else {
        setError(data.message || 'Failed to add protocol');
      }
    } catch (err) {
      setError(`Failed to add protocol: ${err.message}`);
    }
  };

  const exportPDF = async () => {
    setError('');
    setSuccess('');
    try {
      const allUsers = [...users, ...pendingUsers];
      const filteredUsers = allUsers.filter(user => {
        const matchesSearch = !search || 
          user.vu_email.toLowerCase().includes(search.toLowerCase()) ||
          user.username.toLowerCase().includes(search.toLowerCase()) ||
          `${user.first_name || ''} ${user.last_name || ''}`.toLowerCase().includes(search.toLowerCase());
        const matchesCity = !filterCity || user.city === filterCity;
        const matchesRole = !filterRole || user.role === filterRole;
        return matchesSearch && matchesCity && matchesRole;
      });

      if (filteredUsers.length === 0) {
        setError('No users found with current filters');
        return;
      }

      const doc = new jsPDF();
      doc.text('MOBILE BIO LAB User Report', 105, 20, { align: 'center' });
      doc.setFontSize(10);
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, 105, 30, { align: 'center' });

      doc.autoTable({
        head: [['Name', 'Username', 'Email', 'City', 'Role', 'Verified', 'Approved']],
        body: filteredUsers.map(user => [
          `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'N/A',
          user.username,
          user.vu_email,
          user.city || 'N/A',
          user.role,
          user.is_verified ? 'Yes' : 'No',
          user.is_approved ? 'Yes' : 'No',
        ]),
        startY: 40,
        styles: { fontSize: 10, cellPadding: 2 },
        headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontStyle: 'bold' },
      });

      doc.save('user-report.pdf');
      setSuccess('PDF report downloaded successfully');
      users.forEach(user => {
        if (['Student', 'Researcher', 'Technician'].includes(user.role)) {
          createNotification(
            user.id,
            'report_generated',
            'User Report Generated',
            'A new user report has been generated by the admin.'
          );
        }
      });
    } catch (err) {
      setError(`Failed to export PDF: ${err.message}`);
    }
  };

  const uploadAttachment = async (e) => {
    e.preventDefault();
    if (!attachmentFile || !viewingSample) {
      setError('Please select a file and ensure a sample is selected');
      return;
    }
    if (!viewingSample.id || isNaN(viewingSample.id)) {
      console.error('Invalid sample ID:', viewingSample.id);
      setError('Invalid sample ID');
      return;
    }
    setError('');
    setSuccess('');
    const formData = new FormData();
    formData.append('sample_id', viewingSample.id);
    formData.append('file', attachmentFile);
    try {
      const res = await fetch('/api/admin/sample-attachments', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess('Attachment uploaded successfully');
        setSampleAttachments([...sampleAttachments, data]);
        setAttachmentFile(null);
        setUploadingAttachment(false);
        createNotification(
          viewingSample.user_id,
          'attachment_added',
          'New Attachment Added',
          `A new attachment has been added to your sample (${viewingSample.sample_id}).`
        );
      } else {
        setError(data.message || 'Failed to upload attachment');
      }
    } catch (err) {
      console.error('Upload error:', err);
      setError('Failed to upload attachment: ' + err.message);
    }
  };

  const deleteAttachment = async (attachmentId) => {
    if (!confirm('Are you sure you want to delete this attachment?')) return;
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/admin/sample-attachments?id=${attachmentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess('Attachment deleted successfully');
        setSampleAttachments(sampleAttachments.filter(att => att.id !== attachmentId));
        const sample = samples.find(s => s.id === viewingSample.id);
        if (sample) {
          createNotification(
            sample.user_id,
            'attachment_deleted',
            'Attachment Deleted',
            `An attachment has been deleted from your sample (${viewingSample.sample_id}).`
          );
        }
      } else {
        setError(data.message || 'Failed to delete attachment');
      }
    } catch (err) {
      setError('Failed to delete attachment: ' + err.message);
    }
  };

const fetchNotifications = async (pageNum = 1) => {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      setError('No authentication token found. Please log in again.');
      router.push('/login');
      return;
    }
    const res = await fetch(`/api/notifications?is_read=0&page=${pageNum}&limit=${notificationsPerPage}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      const validNotifications = data.filter(notification => {
        try {
          if (!notification.id || isNaN(notification.id)) {
            console.warn(`Skipping notification with invalid ID:`, notification);
            return false;
          }
          if (!notification.title?.trim() || !notification.body?.trim()) {
            console.warn(`Skipping notification ID ${notification.id}: Empty title or body`, notification);
            return false;
          }
          if (!notification.user_id) {
            console.warn(`Skipping notification ID ${notification.id}: Missing user_id`, notification);
            return false;
          }
          return true;
        } catch (err) {
          console.warn(`Skipping notification ID ${notification.id}: Error processing`, err.message);
          return false;
        }
      });
      setNotifications(pageNum === 1 ? validNotifications : [...notifications, ...validNotifications]);
      setHasMore(data.length === notificationsPerPage);
    } else {
      setError(data.message || 'Failed to fetch notifications');
      if (res.status === 401) {
        router.push('/login');
      }
    }
  } catch (err) {
    setError('Failed to fetch notifications: ' + err.message);
  }
};

const markNotificationAsRead = async (id) => {
  try {
    if (!id || isNaN(id)) {
      console.error('Invalid notification ID:', id);
      setError('Invalid notification ID');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      console.error('No authentication token found');
      setError('No authentication token found. Please log in again.');
      router.push('/login');
      return;
    }

    const res = await fetch(`/api/notifications/${id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ is_read: true }),
    });

    if (res.ok) {
      setNotifications(notifications.filter(n => n.id !== id));
      setSuccess('Notification marked as read');
    } else {
      const data = await res.json();
      console.error('Failed to mark notification as read:', {
        notificationId: id,
        status: res.status,
        message: data.message,
      });
      if (res.status === 401) {
        setError(data.message || 'Session expired. Please log in again.');
        router.push('/login');
      } else if (res.status === 404) {
        setError('Notification not found or you do not have permission.');
      } else {
        setError(data.message || 'Failed to mark notification as read');
      }
    }
  } catch (err) {
    console.error('Error in markNotificationAsRead:', {
      notificationId: id,
      error: err.message,
    });
    setError(`Failed to mark notification as read: ${err.message}`);
  }
};

const renderNotifications = () => {
  const validNotifications = notifications.filter(notification => {
    try {
      return (
        notification.id &&
        Number.isInteger(notification.id) &&
        notification.user_id &&
        notification.title?.trim() &&
        notification.body?.trim()
      );
    } catch (err) {
      console.warn(`Skipping invalid notification:`, notification, err);
      return false;
    }
  });

 const handleApproveReservation = async (reservationId) => {
  try {
    const token = localStorage.getItem('token');
    const res = await fetch('/api/reserve/approve', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ reservationId }),
    });
    if (!res.ok) throw new Error('Failed to approve reservation');
    setSuccess('Reservation approved successfully');
    fetchReservations();
  } catch (err) {
    console.error('Approve reservation error:', err.message);
    setError('Failed to approve reservation: ' + err.message);
  }
};

  return (
    <div className="card">
      <h2 className="title">Notifications</h2>
      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}
      {validNotifications.length === 0 ? (
        <p>No valid notifications available</p>
      ) : (
        <>
          <div className="notification-list">
            {validNotifications.map(notification => (
              <div
                key={notification.id}
                className={`notification-item ${notification.is_read ? 'read' : 'unread'}`}
                onClick={() => {
                  if (!notification.is_read && notification.id) {
                    console.log('Calling markNotificationAsRead with ID:', notification.id);
                    markNotificationAsRead(notification.id);
                  }
                }}
                style={{ cursor: notification.is_read ? 'default' : 'pointer' }}
              >
                <div className="notification-content">
                  <h3>{notification.title}</h3>
                  <p>{notification.body}</p>
                  {!notification.is_read && <span className="unread-indicator"></span>}
                </div>
              </div>
            ))}
          </div>
          {hasMore && (
            <button
              className="button load-more-button"
              onClick={() => {
                setPage(prev => prev + 1);
                fetchNotifications(page + 1);
              }}
            >
              Load More
            </button>
          )}
        </>
      )}
    </div>
  );
};
const getFilteredSamples = () => {
  let filtered = Array.isArray(samples) ? samples : [];

  if (filterType !== 'all') {
    filtered = filtered.filter(sample => {
      const dbType = (sample.sample_type || '').toString().toLowerCase().trim();
      const filterKey = filterType.toLowerCase().trim();

      if (filterKey === 'biological') {
        return dbType.includes('biological') || dbType.includes('bio');
      }
      return dbType === filterKey;
    });
  }

  if (dateRange.start && dateRange.end) {
    const startDate = new Date(dateRange.start);
    const endDate = new Date(dateRange.end);
    filtered = filtered.filter(sample => {
      const collectedDate = new Date(sample.collection_date);
      return collectedDate >= startDate && collectedDate <= endDate;
    });
  }

  return filtered;
};
const getChartData = () => {
  const filteredSamples = getFilteredSamples();
  const labels = filteredSamples.map(sample => new Date(sample.collection_date).toLocaleDateString());
  const uniqueLabels = [...new Set(labels)];

  if (chartType === 'line') {
    return {
      labels,
      datasets: [
        {
          label: 'pH',
          data: filteredSamples.map(sample => {
            let fieldConditions = {};
            try {
              fieldConditions = sample.field_conditions ? JSON.parse(sample.field_conditions) : {};
            } catch (err) {
              console.error(`Error parsing field_conditions for sample ${sample.sample_id}:`, err.message);
            }
            return parseFloat(fieldConditions.pH) || 0;
          }),
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.2)',
          fill: true,
        },
        {
          label: 'Temperature (°C)',
          data: filteredSamples.map(sample => {
            let fieldConditions = {};
            try {
              fieldConditions = sample.field_conditions ? JSON.parse(sample.field_conditions) : {};
            } catch (err) {
              console.error(`Error parsing field_conditions for sample ${sample.sample_id}:`, err.message);
            }
            return parseFloat(fieldConditions.temperature) || 0;
          }),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.2)',
          fill: true,
        },
      ],
    };
  } else if (chartType === 'bar') {
    const pHData = uniqueLabels.map(label => {
      const samplesOnDate = filteredSamples.filter(sample => new Date(sample.collection_date).toLocaleDateString() === label);
      const avgPH = samplesOnDate.reduce((sum, sample) => {
        let fieldConditions = {};
        try {
          fieldConditions = sample.field_conditions ? JSON.parse(sample.field_conditions) : {};
        } catch (err) {}
        return sum + (parseFloat(fieldConditions.pH) || 0);
      }, 0) / (samplesOnDate.length || 1);
      return avgPH;
    });
    const tempData = uniqueLabels.map(label => {
      const samplesOnDate = filteredSamples.filter(sample => new Date(sample.collection_date).toLocaleDateString() === label);
      const avgTemp = samplesOnDate.reduce((sum, sample) => {
        let fieldConditions = {};
        try {
          fieldConditions = sample.field_conditions ? JSON.parse(sample.field_conditions) : {};
        } catch (err) {}
        return sum + (parseFloat(fieldConditions.temperature) || 0);
      }, 0) / (samplesOnDate.length || 1);
      return avgTemp;
    });

    return {
      labels: uniqueLabels,
      datasets: [
        {
          label: 'Average pH',
          data: pHData,
          backgroundColor: '#10b981',
        },
        {
          label: 'Average Temperature (°C)',
          data: tempData,
          backgroundColor: '#3b82f6',
        },
      ],
    };
  } if (chartType === 'pie') {
    const types = ['Soil', 'Water', 'Plant', 'Biological Fluids'];
    const typeCounts = types.map(type =>
      filteredSamples.filter(sample => 
        (sample.sample_type || sample.type || '').toLowerCase() === type.toLowerCase()
      ).length
    );

    return {
      labels: types,
      datasets: [
        {
          data: typeCounts,
          backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#ef4444'],
          borderColor: '#fff',
          borderWidth: 2,
          hoverOffset: 25,
        },
      ],
    };
  }
};

const chartOptions = {
  responsive: true,
  plugins: {
    legend: { position: 'top' },
    title: { display: true, text: chartType === 'pie' ? 'Sample Type Distribution' : 'Biological Data Trends' },
    tooltip: { enabled: true },
  },
  scales: chartType !== 'pie' ? {
    x: { title: { display: true, text: 'Date' } },
    y: { title: { display: true, text: 'Value' } },
  } : {},
};

const handleSaveReport = async () => {
  setError('');
  setSuccess('');
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      setError('No authentication token found. Please log in again.');
      setTimeout(() => router.push('/login'), 2000);
      return;
    }

    const chartData = getChartData();
    const res = await fetch('/api/admin/save-report', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: `Admin Report - ${new Date().toLocaleDateString()}`,
        description: 'Automatically generated report from admin dashboard',
        chartType,
        filterType,
        dateRange,
        chartData: JSON.stringify(chartData),
        parameters: { filterType, dateRange },
        analysis_results: JSON.stringify({
          totalSamples: getFilteredSamples().length,
        }),
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.message || 'Failed to save report');
    }

    const data = await res.json();
    setSuccess('Report saved successfully');

    // Notify users if needed
    users.forEach(user => {
      if (['Student', 'Researcher', 'Technician'].includes(user.role)) {
        createNotification(
          user.id,
          'report_generated',
          'New Admin Report Generated',
          `Admin has generated a new report (ID: ${data.id}).`
        );
      }
    });

    return data.id;
  } catch (err) {
    console.error('Save report error:', err.message);
    setError('Failed to save report: ' + err.message);
  }
};

const handleExportReport = async () => {
  if (!adminProfile) {
    setError('Admin profile not loaded');
    return;
  }

  try {
    // Get filtered samples
    const filteredSamples = getFilteredSamples();
    if (filteredSamples.length === 0) {
      setError('No samples match the selected filters');
      return;
    }

    // Calculate summary statistics
    const averagePH = filteredSamples.reduce((sum, sample) => {
      let fieldConditions = {};
      try {
        fieldConditions = sample.field_conditions ? JSON.parse(sample.field_conditions) : {};
      } catch (err) {}
      return sum + (parseFloat(fieldConditions.pH) || 0);
    }, 0) / filteredSamples.length || 0;
    const averageTemp = filteredSamples.reduce((sum, sample) => {
      let fieldConditions = {};
      try {
        fieldConditions = sample.field_conditions ? JSON.parse(sample.field_conditions) : {};
      } catch (err) {}
      return sum + (parseFloat(fieldConditions.temperature) || 0);
    }, 0) / filteredSamples.length || 0;
    const typeCounts = filteredSamples.reduce((acc, sample) => {
      acc[sample.sample_type] = (acc[sample.sample_type] || 0) + 1;
      return acc;
    }, {});
    const contaminatedCount = filteredSamples.filter(sample => {
      let fieldConditions = {};
      try {
        fieldConditions = sample.field_conditions ? JSON.parse(sample.field_conditions) : {};
      } catch (err) {}
      const ph = parseFloat(fieldConditions.pH);
      return !isNaN(ph) && (ph < 6 || ph > 8);
    }).length;

    const doc = new jsPDF();
    doc.setFont('helvetica', 'normal');

    // Cover Page
    doc.setFillColor(16, 185, 129); 
    doc.rect(0, 0, 210, 297, 'F'); 
    doc.setTextColor(255, 255, 255); 
    doc.setFontSize(16);
    doc.text('Biological Data Report - Mobile Bio Lab', 105, 20, { align: 'center' });
    doc.setFontSize(12);
    let yOffset = 40;
    doc.text(`Generated by: Admin (${adminProfile.vu_id || 'N/A'})`, 105, yOffset, { align: 'center' });
    yOffset += 10;
    doc.text(`Date: ${new Date().toLocaleDateString('en-GB')}`, 105, yOffset, { align: 'center' });
    yOffset += 10;
    doc.text('Powered by Virtual University', 105, yOffset, { align: 'center' });

    // profile picture
    if (adminProfile.profile_picture) {
      try {
        const response = await fetch(adminProfile.profile_picture);
        if (!response.ok) throw new Error('Failed to fetch profile picture');
        const blob = await response.blob();
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        await new Promise(resolve => {
          reader.onloadend = () => {
            const base64Image = reader.result;
            doc.addImage(base64Image, 'JPEG', 80, yOffset + 10, 50, 50);
            resolve();
          };
        });
        yOffset += 60;
      } catch (err) {
        console.error('Image fetch error for PDF:', err.message);
      }
    }

    // Summary Page
    doc.addPage();
    doc.setFillColor(245, 245, 245);
    doc.rect(0, 0, 210, 297, 'F');
    doc.setTextColor(17, 24, 39); 
    doc.setFontSize(16);
    doc.text('Report Summary', 105, 20, { align: 'center' });
    yOffset = 40;

    // Report Metadata
    doc.setFontSize(12);
    doc.text(`Chart Type: ${chartType.toUpperCase() || 'N/A'}`, 20, yOffset);
    yOffset += 10;
    doc.text(`Sample Type: ${filterType === 'all' ? 'All Types' : filterType || 'N/A'}`, 20, yOffset);
    yOffset += 10;
   

    // Chart Image
    const canvas = document.querySelector('.chart-container canvas');
    if (canvas) {
      try {
        const chartImage = canvas.toDataURL('image/jpeg', 0.8);
        doc.addImage(chartImage, 'JPEG', 20, yOffset, 170, 100);
        yOffset += 110;
      } catch (err) {
        console.error('Chart image error:', err.message);
        doc.setTextColor(220, 38, 38);
        doc.text('Chart not available', 20, yOffset);
        doc.setTextColor(17, 24, 39);
        yOffset += 10;
      }
    } else {
      doc.setTextColor(220, 38, 38);
      doc.text('Chart not available', 20, yOffset);
      doc.setTextColor(17, 24, 39);
      yOffset += 10;
    }

    // Summary Table
    doc.setFontSize(14);
    doc.text('Summary Statistics', 20, yOffset);
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.3);
    doc.line(20, yOffset + 2, 190, yOffset + 2);
    yOffset += 10;

    autoTable(doc, {
      startY: yOffset,
      head: [['Metric', 'Value']],
      body: [
        ['Total Samples', filteredSamples.length.toString()],
        ['Average pH', averagePH.toFixed(2)],
        ['Average Temperature (°C)', averageTemp.toFixed(2)],
        ['Contaminated Samples (pH <6 or >8)', contaminatedCount.toString()],
      ],
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 10,
        textColor: [17, 24, 39],
        lineColor: [16, 185, 129],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [16, 185, 129],
        textColor: [255, 255, 255],
      },
      margin: { left: 20, right: 20 },
    });
    yOffset = doc.lastAutoTable.finalY + 20;

    // Sample Types Table
    const typeCountEntries = Object.entries(typeCounts);
    if (typeCountEntries.length > 0) {
      doc.setFontSize(14);
      doc.text('Sample Type Distribution', 20, yOffset);
      doc.line(20, yOffset + 2, 190, yOffset + 2);
      yOffset += 10;

      autoTable(doc, {
        startY: yOffset,
        head: [['Type', 'Count']],
        body: typeCountEntries.map(([type, count]) => [type, count.toString()]),
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 10,
          textColor: [17, 24, 39],
          lineColor: [16, 185, 129],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [16, 185, 129],
          textColor: [255, 255, 255],
        },
        margin: { left: 20, right: 20 },
      });
      yOffset = doc.lastAutoTable.finalY + 20;
    }

    // Sample Locations Table
    const validGeos = filteredSamples.filter(
      (s) => s.geolocation && s.geolocation.latitude && s.geolocation.longitude
    );

    if (validGeos.length > 0) {
      const estimatedTableHeight = 10 + validGeos.length * 5;
      if (yOffset + estimatedTableHeight > 277) {
        doc.addPage();
        doc.setFillColor(245, 245, 245);
        doc.rect(0, 0, 210, 297, 'F');
        yOffset = 20;
      }

      doc.setTextColor(17, 24, 39);
      doc.setFontSize(14);
      doc.text('Sample Locations', 20, yOffset);
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(0.3);
      doc.line(20, yOffset + 2, 190, yOffset + 2);
      yOffset += 10;

      autoTable(doc, {
        startY: yOffset,
        head: [['Sample ID', 'Type', 'Latitude', 'Longitude']],
        body: validGeos.map(s => [
          s.sample_id,
          s.sample_type,
          parseFloat(s.geolocation.latitude).toFixed(6),
          parseFloat(s.geolocation.longitude).toFixed(6),
        ]),
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 10,
          textColor: [17, 24, 39],
          lineColor: [16, 185, 129],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [16, 185, 129],
          textColor: [255, 255, 255],
        },
        margin: { left: 20, right: 20 },
      });
      yOffset = doc.lastAutoTable.finalY + 20;
    } else {
      if (yOffset > 257) {
        doc.addPage();
        doc.setFillColor(245, 245, 245);
        doc.rect(0, 0, 210, 297, 'F');
        yOffset = 20;
      }
      doc.setTextColor(17, 24, 39);
      doc.setFontSize(14);
      doc.text('Sample Locations', 20, yOffset);
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(0.3);
      doc.line(20, yOffset + 2, 190, yOffset + 2);
      yOffset += 10;
      doc.setTextColor(220, 38, 38);
      doc.text('No geolocation data available', 20, yOffset);
      doc.setTextColor(17, 24, 39);
      yOffset += 10;
    }

   // Map Image
    if (validGeos.length > 0) {
      if (yOffset > 197) { 
        doc.addPage();
        doc.setFillColor(245, 245, 245);
        doc.rect(0, 0, 210, 297, 'F');
        yOffset = 20;
      }
      doc.setTextColor(17, 24, 39);
      doc.setFontSize(14);
      doc.text('Sample Locations Map', 20, yOffset);
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(0.3);
      doc.line(20, yOffset + 2, 190, yOffset + 2);
      yOffset += 10;

      const mapContainer = document.querySelector('.map-container');
      if (mapContainer) {
        try {
          console.log('Waiting for map tiles to load...');
          await new Promise(resolve => setTimeout(resolve, 2000)); 
          
          const canvas = await html2canvas(mapContainer, {
            useCORS: true,
            scale: 2, 
            logging: true,
            backgroundColor: '#ffffff',
            allowTaint: false,
            imageTimeout: 15000, 
            onclone: (clonedDoc) => {
              const clonedMap = clonedDoc.querySelector('.map-container');
              if (clonedMap) {
                clonedMap.style.visibility = 'visible';
                clonedMap.style.opacity = '1';
                clonedMap.style.width = '1000px';
                clonedMap.style.height = '400px';
              }
            },
          });
          console.log('Map captured successfully, canvas size:', canvas.width, canvas.height);
          const mapImage = canvas.toDataURL('image/jpeg', 0.8);
          doc.addImage(mapImage, 'JPEG', 20, yOffset, 170, 100);
          yOffset += 110;
        } catch (err) {
          console.error('Map capture error:', err.message, err.stack);
          doc.setTextColor(220, 38, 38);
          doc.text(`Map not available: ${err.message}`, 20, yOffset);
          doc.setTextColor(17, 24, 39);
          yOffset += 10;
        }
      } else {
        console.error('Map container not found');
        doc.setTextColor(220, 38, 38);
        doc.text('Map not available: Container not found', 20, yOffset);
        doc.setTextColor(17, 24, 39);
        yOffset += 10;
      }
    }

    // Add Footer
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text(`Page ${i} of ${pageCount}`, 190, 287, { align: 'right' });
    }

    const reportId = `admin_${Date.now()}`;
    const fileName = `report_${adminProfile.vu_id || 'admin'}_${reportId}.pdf`;

    // Download PDF
    doc.save(fileName);
    setSuccess('Report exported successfully');
  } catch (err) {
    console.error('Export report error:', err.message, err.stack);
    setError('Failed to export report: ' + err.message);
  }
};
  useEffect(() => {
    fetch('/api/admin/samples').then(r => r.json()).then(setSamples);
  }, []);

  const parseConditions = (cond) => {
    if (!cond) return {};
    if (typeof cond === 'object') return cond;
    try {
      return JSON.parse(cond.replace(/\\"/g, '"'));
    } catch {
      return {};
    }
  };
  const DataSummary = ({ samples }) => {
    let totalPH = 0, totalTemp = 0, count = 0, contaminated = 0;
    const types = {};

    samples.forEach(s => {
      const c = parseConditions(s.conditions);
      const pH = parseFloat(c.pH || c.ph || 0);
      const temp = parseFloat(c.temperature || c.temp || 0);

      if (pH > 0) {
        totalPH += pH;
        totalTemp += temp;
        count++;
      }
      if (pH > 0 && (pH < 6 || pH > 8)) contaminated++;

      const type = s.sample_type || s.type || 'Unknown';
      types[type] = (types[type] || 0) + 1;
    });

    return (
      <div className="summary">
        <h3>Data Summary</h3>
        <p><strong>Total:</strong> {samples.length}</p>
        <p><strong>Avg pH:</strong> <span style={{color: 'green', fontWeight: 'bold'}}>
          {count ? (totalPH/count).toFixed(2) : '0.00'}
        </span></p>
        <p><strong>Avg Temp:</strong> {(count ? totalTemp/count : 0).toFixed(1)} °C</p>
        <p><strong>Contaminated:</strong> {contaminated}</p>
        <h4>By Type</h4>
        <ul>
          {Object.entries(types).map(([t, c]) => (
            <li key={t}><strong>{t}:</strong> {c}</li>
          ))}
        </ul>
      </div>
    );
  };
  const SampleMap = ({ samples }) => {
  const validGeos = samples.filter(s => s.geolocation?.latitude);

  const MapEvents = () => {
    
const MapEvents = () => {
  const map = useMap(); 
  useEffect(() => {
    const timer = setTimeout(() => {
      window.GLOBAL_MAP = map;
      map.invalidateSize();
      map.setZoom(8);
      console.log('MAP READY FOR PDF! ZOOM 8 SET!');
    }, 2000);
    return () => clearTimeout(timer);
  }, [map]);

  return null;
};
    
    return null;
  };

  if (validGeos.length === 0) return <div>No data</div>;

  return (
    <div className="map-container">
      <MapContainer
        center={[31.5204, 74.3587]}
        zoom={8}
        style={{ height: '520px', width: '100%' }}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapEvents />
        {validGeos.map(s => (
          <Marker
            key={s.sample_id}
            position={[parseFloat(s.geolocation.latitude), parseFloat(s.geolocation.longitude)]}
          >
            <Popup>{s.sample_id}</Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};
  const handleSaveAndExport = async () => {
    setSuccess(''); setError('');
    try {
      const res = await fetch('/api/admin/save-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Report ${new Date().toLocaleDateString()}`,
          chartType,
          filterType,
          dateRange,
          parameters: { filterType, dateRange },
          analysis_results: JSON.stringify({
            avgPH: samples.length ? totalPH/count : 0,
            total: samples.length
          })
        })
      });

      const data = await res.json();
      if (res.ok) {
        setSuccess(`Report Saved! ID: ${data.id}`);
        window.open(`/api/admin/export-pdf?id=${data.id}`, '_blank');
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Failed: ' + err.message);
    }
  };

  return (
    <div className="dashboard-wrapper">
      <header className="dashboard-header">
        <h1 className="dashboard-title">VU Research Lab – Admin Portal</h1>
        <div className="header-actions">
          <span className="admin-greeting">Hi, {adminProfile?.first_name || 'Admin'}</span>
          <button className="logout-btn" onClick={logout}>
            <i className="fas fa-sign-out-alt"></i> Logout
          </button>
        </div>
      </header>

      <div className="dashboard-body">
        <nav className="sidebar">
  {[
    { id: 'adminProfile', icon: 'fa-user', label: 'Profile' },
    { id: 'userManagement', icon: 'fa-users', label: 'Users' },
    { id: 'sampleModeration', icon: 'fa-vial', label: 'Samples' },
    { id: 'reservationManagement', icon: 'fa-calendar-check', label: 'Reservations' },
    { id: 'protocolManagement', icon: 'fa-file-alt', label: 'Protocols' },
    { id: 'dataVisualization', icon: 'fa-chart-line', label: 'Analytics' },
    { id: 'overview', icon: 'fa-tachometer-alt', label: 'Overview' },
    { id: 'systemLogs', icon: 'fa-clipboard-list', label: 'Logs' },
    { id: 'activityHistory', icon: 'fa-history', label: 'Activity' },
    {
      id: 'notifications',
      icon: 'fa-bell',
      label: 'Alerts',
      badge: notifications.filter(n => !n.is_read).length > 0 
        ? notifications.filter(n => !n.is_read).length 
        : null
    }, 
  ].map(item => (
    <button
      key={item.id}
      className={`sidebar-btn ${activeSection === item.id ? 'active' : ''}`}
      onClick={() => setActiveSection(item.id)}
      style={{ position: 'relative' }}
    >
      <i className={`fas ${item.icon}`}></i> {item.label}
      {item.badge !== null && item.badge > 0 && (
        <span className="sidebar-badge">
          {item.badge > 99 ? '99+' : item.badge}
        </span>
      )}
    </button>
  ))}
</nav>

        <main className="main-content">
          {error && <div className="msg error">{error}</div>}
          {success && <div className="msg success">{success}</div>}

          {activeSection === 'adminProfile' && (
            <section className="card profile-card">
              <h2 className="section-title">Administrator Profile</h2>
              {adminProfile ? (
  <div className="profile-grid">
    {adminProfile.profile_picture ? (
      <img 
        src={adminProfile.profile_picture} 
        alt="Admin Profile" 
        className="profile-img"
        onError={(e) => {
          e.target.onerror = null;
          e.target.src = '/default-avatar.png'; 
        }}
      />
    ) : (
      <div className="profile-img-placeholder">
        <i className="fas fa-user-circle fa-5x" style={{ color: '#94a3b8' }}></i>
      </div>
    )}

    <div className="profile-details">
      {[
        ['First Name', adminProfile.first_name],
        ['Last Name', adminProfile.last_name],
        ['Username', adminProfile.username],
        ['VU ID', adminProfile.vu_id],
        ['Email', adminProfile.vu_email],
        ['Mobile', adminProfile.mobile_number],
        ['Role', adminProfile.role],
        ['City', adminProfile.city],
      ].map(([label, value]) => (
        <p key={label}><strong>{label}:</strong> {value || '—'}</p>
      ))}
    </div>

    <div className="profile-actions">
      <button className="btn primary" onClick={handleAdminProfilePDF}>
        Export PDF
      </button>
    </div>
  </div>
) : (
  <p className="loading">Loading profile…</p>
)}
            </section>
          )}

          {activeSection === 'userManagement' && (
            <section className="card">
              <h2 className="section-title">User Management</h2>
              <div className="toolbar">
                <input type="text" placeholder="Search…" className="search-input" value={search} onChange={e => setSearch(e.target.value)} />
                <select className="filter-select" value={filterCity} onChange={e => setFilterCity(e.target.value)}>
                  <option value="">All Cities</option>
                  {cities.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <select className="filter-select" value={filterRole} onChange={e => setFilterRole(e.target.value)}>
                  <option value="">All Roles</option>
                  {roles.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <button className="btn export" onClick={exportPDF}>
                  <i className="fas fa-file-pdf"></i> Report
                </button>
              </div>

              <div className="sub-section">
                <h3>Pending Approvals</h3>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th><th>Username</th><th>Email</th><th>City</th><th>Role</th><th>Verified</th><th>Approved</th><th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingUsers.map(u => (
                      <tr key={u.id}>
                        <td>{u.first_name} {u.last_name}</td>
                        <td>{u.username}</td>
                        <td>{u.vu_email}</td>
                        <td>{u.city || '—'}</td>
                        <td>{u.role}</td>
                        <td>{u.is_verified ? 'Yes' : 'No'}</td>
                        <td>{u.is_approved ? 'Yes' : 'No'}</td>
                        <td className="actions">
                          <button className="btn mini view" onClick={() => startViewing(u)}><i className="fas fa-eye"></i></button>
                          {!u.is_verified ? (
                            <button className={`btn mini email ${sendingEmail === u.id ? 'sending' : ''}`} onClick={() => verifyUser(u.id)}><i className="fas fa-envelope"></i></button>
                          ) : (
                            <button className="btn mini approve" onClick={() => approveUser(u.id)}><i className="fas fa-check"></i></button>
                          )}
                          <button className="btn mini delete" onClick={() => deleteUser(u.id)}><i className="fas fa-trash"></i></button>
                        </td>
                      </tr>
                    ))}
                    {pendingUsers.length === 0 && <tr><td colSpan={8} className="empty">No pending users</td></tr>}
                  </tbody>
                </table>
              </div>

              <div className="sub-section">
                <h3>Approved Users</h3>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th><th>Username</th><th>Email</th><th>City</th><th>Role</th><th>Verified</th><th>Approved</th><th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id}>
                        <td>{u.first_name} {u.last_name}</td>
                        <td>{u.username}</td>
                        <td>{u.vu_email}</td>
                        <td>{u.city || '—'}</td>
                        <td>{u.role}</td>
                        <td>{u.is_verified ? 'Yes' : 'No'}</td>
                        <td>{u.is_approved ? 'Yes' : 'No'}</td>
                        <td className="actions">
                          <button className="btn mini view" onClick={() => startViewing(u)}><i className="fas fa-eye"></i></button>
                          <button className="btn mini edit" onClick={() => startEditing(u)}><i className="fas fa-edit"></i></button>
                          <button className="btn mini delete" onClick={() => deleteUser(u.id)}><i className="fas fa-trash"></i></button>
                        </td>
                      </tr>
                    ))}
                    {users.length === 0 && <tr><td colSpan={8} className="empty">No approved users</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeSection === 'sampleModeration' && (
            <section className="card">
              <h2 className="section-title">Sample Moderation</h2>
              <div className="toolbar">
                <select className="filter-select" value={sampleFilterType} onChange={e => setSampleFilterType(e.target.value)}>
                  <option value="">All Types</option>
                  <option value="Water">Water</option>
                  <option value="Soil">Soil</option>
                  <option value="Plant">Plant</option>
                  <option value="Biological Fluids">Biological Fluids</option>
                </select>
                <input type="date" className="date-input" value={dateRange.start} onChange={e => setDateRange({ ...dateRange, start: e.target.value })} />
                <input type="date" className="date-input" value={dateRange.end} onChange={e => setDateRange({ ...dateRange, end: e.target.value })} />
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sample ID</th><th>User</th><th>Type</th><th>pH</th><th>Temp (°C)</th><th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.isArray(samples) ? samples.map(s => {
                    let fc = {};
                    try { fc = JSON.parse(s.field_conditions || '{}'); } catch {}
                    return (
                      <tr key={s.id}>
                        <td>{s.sample_id}</td>
                        <td>{s.user_email}</td>
                        <td>{s.sample_type}</td>
                        <td>{fc.pH != null ? Number(fc.pH).toFixed(2) : '—'}</td>
                        <td>{fc.temperature != null ? Number(fc.temperature).toFixed(2) : '—'}</td>
                        <td>{new Date(s.collection_date).toLocaleDateString()}</td>
                      </tr>
                    );
                  }) : <tr><td colSpan={6} className="loading">Loading…</td></tr>}
                  {Array.isArray(samples) && samples.length === 0 && <tr><td colSpan={6} className="empty">No samples</td></tr>}
                </tbody>
              </table>
            </section>
          )}

          {activeSection === 'reservationManagement' && (
            <section className="card">
              <h2 className="section-title">Reservation Management</h2>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th><th>User</th><th>Date</th><th>Time</th><th>Status</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reservations.map(r => (
                    <tr key={r.id}>
                      <td>{r.id}</td>
                      <td>{r.user_email}</td>
                      <td>{r.slot_date}</td>
                      <td>{r.slot_time}</td>
                      <td>{r.status}</td>
                      <td className="actions">
                        {r.status === 'pending' && (
                          <>
                            <button className="btn mini approve" onClick={() => moderateReservation(r.id, 'confirmed')}><i className="fas fa-check"></i></button>
                            <button className="btn mini delete" onClick={() => moderateReservation(r.id, 'cancelled')}><i className="fas fa-times"></i></button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {reservations.length === 0 && <tr><td colSpan={6} className="empty">No reservations</td></tr>}
                </tbody>
              </table>
            </section>
          )}

{activeSection === 'protocolManagement' && (
  <section className="card">
    <h2 className="section-title">Protocol Management</h2>

    <div className="toolbar">
      <input
        type="text"
        placeholder="Search protocols…"
        className="search-input"
        value={protocolSearch}
        onChange={e => setProtocolSearch(e.target.value)}
      />
      <select
        className="filter-select"
        value={protocolFilterType}
        onChange={e => setProtocolFilterType(e.target.value)}
      >
        <option value="">All Types</option>
        <option value="DNA Analysis">DNA Analysis</option>
        <option value="Microbiology">Microbiology</option>
        <option value="Environmental">Environmental</option>
      </select>
    </div>

    <form onSubmit={editingProtocol ? updateProtocol : addProtocol} className="protocol-form">
      <input type="hidden" value={editingProtocol?.id ?? ''} />
      <div className="form-group">
        <label className="form-label">Title <span className="required">*</span></label>
        <input
          type="text"
          className="form-input"
          value={protocolForm.title}
          onChange={e => setProtocolForm({ ...protocolForm, title: e.target.value })}
          placeholder="e.g., DNA Extraction Protocol"
          required
        />
      </div>

      <div className="form-group">
        <label className="form-label">Experiment Type <span className="required">*</span></label>
        <select
          className="form-input"
          value={protocolForm.experiment_type}
          onChange={e => setProtocolForm({ ...protocolForm, experiment_type: e.target.value })}
          required
        >
          <option value="">Select Type</option>
          <option value="DNA Analysis">DNA Analysis</option>
          <option value="Microbiology">Microbiology</option>
          <option value="Environmental">Environmental</option>
        </select>
      </div>

      <div className="form-group">
        <label className="form-label">Sample Type <span className="required">*</span></label>
        <select
          className="form-input"
          value={protocolForm.sample_type}
          onChange={e => setProtocolForm({ ...protocolForm, sample_type: e.target.value })}
          required
        >
          <option value="">Select Type</option>
          <option value="Water">Water</option>
          <option value="Soil">Soil</option>
          <option value="Plant">Plant</option>
          <option value="Biological Fluid">Biological Fluid</option>
        </select>
      </div>

      <div className="form-group">
        <label className="form-label">Content <span className="required">*</span></label>
        <textarea
          className="form-textarea"
          rows={6}
          value={protocolForm.content}
          onChange={e => setProtocolForm({ ...protocolForm, content: e.target.value })}
          placeholder="Enter detailed steps…"
          required
        />
      </div>

      <div className="modal-footer" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
        <button type="submit" className="btn primary">
          {editingProtocol ? 'Update Protocol' : 'Add New Protocol'}
        </button>
        {editingProtocol && (
          <button type="button" className="btn secondary" onClick={cancelEdit}>
            Cancel
          </button>
        )}
      </div>
    </form>

    <div className="sub-section" style={{ marginTop: '2rem' }}>
      <h3>Existing Protocols</h3>
      <table className="data-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Experiment Type</th>
            <th>Sample Type</th>
            <th style={{ width: '180px' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {protocols.length === 0 ? (
            <tr><td colSpan={4} className="empty">No protocols found.</td></tr>
          ) : (
            protocols.map(p => (
              <tr key={p.id}>
                <td>{p.title}</td>
                <td>{p.experiment_type}</td>
                <td>{p.sample_type}</td>
                <td className="actions">
                  <button
                    className="btn mini view"
                    onClick={() => viewProtocol(p)}
                    title="View full content"
                  >
                    View
                  </button>

                  <button
                    className="btn mini edit"
                    onClick={() => startEdit(p)}
                    title="Edit protocol"
                  >
                    Edit
                  </button>

                  <button
                    className="btn mini delete"
                    onClick={() => deleteProtocol(p.id)}
                    title="Delete protocol"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>

    {viewingProtocol && (
      <div className="modal-overlay" onClick={() => setViewingProtocol(null)}>
        <div className="modal-box" onClick={e => e.stopPropagation()}>
          <h2 className="modal-title">{viewingProtocol.title}</h2>
          <p><strong>Experiment Type:</strong> {viewingProtocol.experiment_type}</p>
          <p><strong>Sample Type:</strong> {viewingProtocol.sample_type}</p>
          <div style={{ marginTop: '1rem', whiteSpace: 'pre-wrap' }}>
            {viewingProtocol.content}
          </div>
          <div className="modal-footer">
            <button className="btn secondary" onClick={() => setViewingProtocol(null)}>
              Close
            </button>
          </div>
        </div>
      </div>
    )}
  </section>
)}

          {activeSection === 'dataVisualization' && (
            <section className="card">
              <h2 className="section-title">Data Visualization & Report</h2>

              <div className="visualization-controls">
                <select className="filter-select" value={chartType} onChange={e => setChartType(e.target.value)}>
                  <option value="line">Line Chart</option>
                  <option value="bar">Bar Chart</option>
                  <option value="pie">Pie Chart</option>
                </select>
                <select className="filter-select" value={filterType} onChange={e => setFilterType(e.target.value)}>
                 <option value="all">All Types</option>
                 <option value="water">Water</option>
                 <option value="soil">Soil</option>
                 <option value="plant">Plant</option>
                 <option value="biological">Biological Fluids</option>
                </select>
              
                <button className="btn primary" onClick={handleSaveReport}>Save</button>
                <button className="btn export" onClick={handleExportReport}>Export PDF</button>
              </div>

              <div className="visualization-grid">
               <div className="chart-container">
  {Array.isArray(samples) && samples.length > 0 ? (
    <>
      {chartType === 'line' && <Line data={getChartData()} options={chartOptions} />}
      {chartType === 'bar' && <Bar data={getChartData()} options={chartOptions} />}
      {chartType === 'pie' && <Pie data={getChartData()} options={chartOptions} />}
    </>
  ) : (
    <p className="empty">No data available for chart.</p>
  )}
</div>
<div className="visualization-block">
  <h3 className="block-title">Data Summary</h3>
{(() => {
  const filteredSamples = getFilteredSamples(); 

  const validSamples = filteredSamples.map(s => {
    try {
      const fc = JSON.parse(s.field_conditions || '{}');
      return {
        ...s,
        pH: typeof fc.pH === 'number' && !isNaN(fc.pH) ? fc.pH : null,
        temp: typeof fc.temperature === 'number' && !isNaN(fc.temperature) ? fc.temperature : null,
      };
    } catch {
      return { ...s, pH: null, temp: null };
    }
  }).filter(s => s.pH !== null || s.temp !== null);

  const phValues = validSamples.map(s => s.pH).filter(v => v !== null);
  const tempValues = validSamples.map(s => s.temp).filter(v => v !== null);

  const avgPh = phValues.length > 0 
    ? (phValues.reduce((a, b) => a + b, 0) / phValues.length).toFixed(2)
    : '—';

  const avgTemp = tempValues.length > 0
    ? (tempValues.reduce((a, b) => a + b, 0) / tempValues.length).toFixed(1)
    : '—';

  const typeCount = {};
  filteredSamples.forEach(s => {
    const type = s.sample_type || 'Unknown';
    typeCount[type] = (typeCount[type] || 0) + 1;
  });

  return (
    <div className="summary-content">
      <div className="summary-row">
        <span className="summary-label">Total Samples:</span>
        <span className="summary-value">{filteredSamples.length}</span>
      </div>
      <div className="summary-row">
        <span className="summary-label">Average pH:</span>
        <span className="summary-value">{avgPh}</span>
      </div>
      <div className="summary-row">
        <span className="summary-label">Average Temperature:</span>
        <span className="summary-value">{avgTemp} °C</span>
      </div>

      <div className="summary-row">
        <span className="summary-label">Samples by Type:</span>
        <div className="type-list">
          {Object.entries(typeCount)
            .sort((a, b) => b[1] - a[1])
            .map(([type, count]) => (
              <div key={type} className="type-item">
                <span className="type-name">{type}</span>
                <span className="type-count">{count}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
})()}
</div>
                <div className="map-container">
                  {samples.length > 0 ? (
                    <MapContainer
                      center={[30.3753, 69.3451]} 
                      zoom={6}
                      style={{ height: '100%', width: '100%', borderRadius: '0.5rem' }}
                    >
                      <TileLayer
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a>'
                      />
                      {samples.filter(s => s.lat && s.lng).map(sample => (
                        <Marker key={sample.id} position={[sample.lat, sample.lng]}>
                          <Popup>
                            <strong>{sample.sample_id}</strong><br />
                            Type: {sample.sample_type}<br />
                            User: {sample.user_email}<br />
                            Date: {new Date(sample.collection_date).toLocaleDateString()}
                          </Popup>
                        </Marker>
                      ))}
                    </MapContainer>
                  ) : (
                    <p className="empty">No location data available.</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeSection === 'overview' && (
            <section className="card">
              <h2 className="section-title">Dashboard Overview</h2>
              <div className="grid-overview">
                <div className="overview-box"><h3>Total Users</h3><p className="big-number">{overview.totalUsers}</p></div>
                <div className="overview-box"><h3>Pending Users</h3><p className="big-number">{overview.pendingUsers}</p></div>
                <div className="overview-box"><h3>Total Samples</h3><p className="big-number">{overview.totalSamples}</p></div>
                <div className="overview-box"><h3>Recent Logs</h3><p className="big-number">{overview.recentLogs}</p></div>
                <div className="overview-box"><h3>Recent Activities</h3><p className="big-number">{overview.recentActivities}</p></div>
              </div>
            </section>
          )}

{activeSection === 'systemLogs' && (
  <section className="card">
    <h2 className="section-title">System Logs</h2>

    <div className="table-wrapper">
      <table className="data-table compact">
        <thead>
          <tr>
            <th style={{ width: '60px' }}>ID</th>
            <th style={{ width: '100px' }}>Admin</th>
            <th style={{ minWidth: '150px' }}>Action</th>
            <th style={{ width: '110px' }}>Table</th>
            <th style={{ width: '90px' }}>Target ID</th>
            <th style={{ minWidth: '180px' }}>Details</th>
            <th style={{ width: '150px' }}>Time</th>
          </tr>
        </thead>
        <tbody>
          {logs.length === 0 ? (
            <tr>
              <td colSpan={7} className="empty">No logs</td>
            </tr>
          ) : (
            logs.map(l => (
              <tr key={l.id}>
                <td>{l.id}</td>
                <td>{l.admin_user_id}</td>
                <td>{l.action}</td>
                <td>{l.target_table || '—'}</td>
                <td>{l.target_id || '—'}</td>
                <td className="truncate">{l.details ? JSON.stringify(l.details) : '—'}</td>
                <td>{new Date(l.created_at).toLocaleString()}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </section>
)}


{activeSection === 'activityHistory' && (
  <section className="card">
    <h2 className="section-title">Activity History</h2>

    <div className="table-wrapper">
      <table className="data-table compact">
        <thead>
          <tr>
            <th style={{ width: '60px' }}>ID</th>
            <th style={{ width: '100px' }}>User</th>
            <th style={{ minWidth: '140px' }}>Type</th>
            <th style={{ minWidth: '180px' }}>Description</th>
            <th style={{ minWidth: '180px' }}>Metadata</th>
            <th style={{ width: '150px' }}>Time</th>
          </tr>
        </thead>
        <tbody>
          {activity.length === 0 ? (
            <tr>
              <td colSpan={6} className="empty">No activity</td>
            </tr>
          ) : (
            activity.map(a => (
              <tr key={a.id}>
                <td>{a.id}</td>
                <td>{a.user_id}</td>
                <td>{a.activity_type}</td>
                <td className="truncate">{a.description || '—'}</td>
                <td className="truncate">{a.metadata ? JSON.stringify(a.metadata) : '—'}</td>
                <td>{new Date(a.created_at).toLocaleString()}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </section>
)}

          {activeSection === 'notifications' && (
            <section className="card">
              <h2 className="section-title">Notifications</h2>
              {notifications.length === 0 ? (
                <p className="empty">No notifications</p>
              ) : (
                <>
                  <div className="notification-list">
                    {notifications.map(n => (
                      <div
                        key={n.id}
                        className={`notification-item ${n.is_read ? 'read' : 'unread'}`}
                        onClick={() => !n.is_read && markNotificationAsRead(n.id)}
                      >
                        <h3>{n.title}</h3>
                        <p>{n.body}</p>
                        {!n.is_read && <span className="unread-dot"></span>}
                      </div>
                    ))}
                  </div>
                  {hasMore && (
                    <button className="btn load-more" onClick={() => { setPage(p => p + 1); fetchNotifications(page + 1); }}>
                      Load More
                    </button>
                  )}
                </>
              )}
            </section>
          )}

          {editingUser && (
            <div className="modal-overlay">
              <div className="modal-box">
                <h2 className="modal-title">Edit User</h2>
                <form onSubmit={updateUser} className="form-grid">
                  {['first_name', 'last_name', 'username', 'vu_id', 'vu_email', 'mobile_number'].map(field => (
                    <input
                      key={field}
                      type={field.includes('email') ? 'email' : 'text'}
                      placeholder={field.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      value={formData[field] || ''}
                      onChange={e => setFormData({ ...formData, [field]: e.target.value })}
                      required={field === 'username' || field === 'vu_email'}
                    />
                  ))}
                  <select value={formData.role || ''} onChange={e => setFormData({ ...formData, role: e.target.value })}>
                    <option value="">Select Role</option>
                    {roles.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                  <input type="text" placeholder="City" value={formData.city || ''} onChange={e => setFormData({ ...formData, city: e.target.value })} />
                  <input type="file" accept="image/*" onChange={handleFileChange} />
                  <div className="modal-footer">
                    <button type="submit" className="btn primary"><i className="fas fa-save"></i> Update</button>
                    <button type="button" className="btn secondary" onClick={cancelEditing}><i className="fas fa-times"></i> Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {viewingUser && (
            <div className="modal-overlay">
              <div className="modal-box">
                <h2 className="modal-title">User Details</h2>
                {viewingUser.profile_picture && <img src={viewingUser.profile_picture} alt="Profile" className="profile-img" />}
                <div className="profile-details">
                  {Object.entries(viewingUser).filter(([k]) => !k.includes('token') && k !== 'profile_picture').map(([k, v]) => (
                    <p key={k}><strong>{k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</strong> {v || '—'}</p>
                  ))}
                </div>
                <button className="btn secondary" onClick={() => setViewingUser(null)}><i className="fas fa-times"></i> Close</button>
              </div>
            </div>
          )}
        </main>
      </div>

      <style jsx>{`
        * { box-sizing: border-box; margin:0; padding:0; }
        body { font-family: 'Inter', system-ui, sans-serif; background:#f5f7fa; color:#1f2937; }
        .dashboard-wrapper { min-height:100vh; display:flex; flex-direction:column; }
        .dashboard-header { background:#0f172a; color:#e2e8f0; padding:1rem 2rem; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 8px rgba(0,0,0,.1); }
        .dashboard-title { font-size:1.5rem; font-weight:600; }
        .header-actions { display:flex; gap:1rem; align-items:center; }
        .admin-greeting { font-size:0.95rem; }
        .logout-btn { background:#64748b; color:#fff; border:none; padding:.5rem 1rem; border-radius:.5rem; cursor:pointer; display:flex; gap:.4rem; font-size:.9rem; }
        .logout-btn:hover { background:#475569; }

        .dashboard-body { flex:1; display:flex; }
        .sidebar { width:260px; background:#1e293b; padding:1.5rem 0; display:flex; flex-direction:column; gap:.25rem; }
        .sidebar-btn { color:#cbd5e1; background:none; border:none; padding:.75rem 1.5rem; text-align:left; font-size:.95rem; display:flex; align-items:center; gap:.75rem; cursor:pointer; transition:all .2s; }
        .sidebar-btn:hover { background:#334155; }
        .sidebar-btn.active { background:#10b981; color:#fff; font-weight:600; }

        .main-content { flex:1; padding:2rem; overflow-y:auto; }
        .msg { padding:.75rem 1rem; border-radius:.5rem; margin-bottom:1rem; font-weight:500; }
        .msg.error { background:#fee2e2; color:#b91c1c; }
        .msg.success { background:#ecfdf5; color:#059669; }

        .card { background:#fff; border-radius:.75rem; box-shadow:0 4px 12px rgba(0,0,0,.05); padding:1.5rem; margin-bottom:1.5rem; }
        .section-title { margin:0 0 1rem; font-size:1.35rem; color:#0f172a; font-weight:600; border-bottom:2px solid #e5e7eb; padding-bottom:.5rem; }

        .toolbar { display:flex; gap:1rem; flex-wrap:wrap; margin-bottom:1.5rem; align-items:center; }
        .search-input { flex:1; min-width:200px; padding:.6rem 1rem; border:1px solid #d1d5db; border-radius:.5rem; font-size:.95rem; }
        .filter-select, .date-input { padding:.6rem 1rem; border:1px solid #d1d5db; border-radius:.5rem; font-size:.95rem; }

        .sub-section { margin-top:2rem; }
        .sub-section h3 { margin:0 0 .75rem; font-size:1.15rem; color:#1e293b; }

        .data-table { width:100%; border-collapse:collapse; font-size:.92rem; }
        .data-table th { background:#10b981; color:#fff; padding:.75rem 1rem; text-align:left; font-weight:600; }
        .data-table td { padding:.75rem 1rem; border-bottom:1px solid #e5e7eb; }
        .data-table tr:hover { background:#f8fafc; }
        .data-table .empty, .data-table .loading { text-align:center; color:#64748b; font-style:italic; }
        .data-table.compact th, .data-table.compact td { padding:.5rem .75rem; font-size:.85rem; }

        .actions { display:flex; gap:.4rem; }
        .btn { padding:.4rem .6rem; border:none; border-radius:.4rem; cursor:pointer; font-size:.85rem; display:inline-flex; align-items:center; gap:.3rem; transition:all .2s; }
        .btn.mini { padding:.35rem .5rem; font-size:.8rem; }
        .btn.view { background:#3b82f6; color:#fff; }
        .btn.edit { background:#f59e0b; color:#fff; }
        .btn.delete { background:#ef4444; color:#fff; }
        .btn.approve { background:#10b981; color:#fff; }
        .btn.email { background:#8b5cf6; color:#fff; }
        .btn.email.sending { background:#6366f1; }
        .btn.primary { background:#0f172a; color:#fff; }
        .btn.secondary { background:#64748b; color:#fff; }
        .btn.export { background:#10b981; color:#fff; }
        .btn.load-more { display:block; margin:1.5rem auto; background:#10b981; color:#fff; }

        .protocol-form { display: grid; gap: 1.5rem; margin-bottom: 2rem; }
        .form-group { display: flex; flex-direction: column; gap: 0.5rem; }
        .form-label { font-size: 0.95rem; font-weight: 600; color: #1e293b; }
        .required { color: #ef4444; }
        .form-input, .form-textarea { 
          width: 100%; padding: 0.75rem 1rem; 
          border: 1px solid #d1d5db; 
          border-radius: 0.5rem; 
          font-size: 0.95rem; 
          background: #f9fafb; 
          transition: border-color 0.2s; 
        }
        .form-input:focus, .form-textarea:focus { 
          outline: none; 
          border-color: #10b981; 
          box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.1); 
        }
        .form-textarea { resize: vertical; min-height: 120px; }
        .btn.full-width { width: 100%; padding: 0.75rem; font-size: 1rem; justify-content: center; }

        .profile-card .profile-grid { display:grid; grid-template-columns:120px 1fr auto; gap:1.5rem; align-items:start; }
        .profile-img { width:120px; height:120px; border-radius:50%; object-fit:cover; border:4px solid #e5e7eb; }
        .profile-details p { margin:0.4rem 0; }
        .profile-details strong { color:#0f172a; }

        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,.5); display:flex; align-items:center; justify-content:center; z-index:1000; }
        .modal-box { background:#fff; border-radius:.75rem; width:90%; max-width:560px; max-height:90vh; overflow-y:auto; padding:1.5rem; box-shadow:0 10px 30px rgba(0,0,0,.2); }
        .modal-title { margin:0 0 1rem; font-size:1.35rem; color:#0f172a; }
        .form-grid { display:grid; gap:1rem; }
        .modal-footer { margin-top:1.5rem; display:flex; gap:.75rem; justify-content:flex-end; }

        .notification-list { display:flex; flex-direction:column; gap:1rem; }
        .notification-item { background:#f9fafb; border-radius:.5rem; padding:1rem; border:1px solid #d1d5db; position:relative; cursor:pointer; }
        .notification-item.unread { background:#e0f2fe; border-left:4px solid #3b82f6; }
        .notification-item h3 { margin:0 0 .5rem; font-size:1.1rem; color:#1e293b; }
        .notification-item p { margin:0; font-size:.95rem; color:#374151; }
        .unread-dot { position:absolute; top:1rem; right:1rem; width:10px; height:10px; background:#3b82f6; border-radius:50%; }

        .grid-overview { display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:1.5rem; }
        .overview-box { background:#f0fdf4; padding:1.5rem; border-radius:.75rem; text-align:center; }
        .overview-box h3 { margin:0 0 .5rem; font-size:1rem; color:#1e3a8a; }
        .big-number { margin:0; font-size:2rem; font-weight:700; color:#10b981; }

        .visualization-controls { display:flex; gap:1rem; flex-wrap:wrap; margin-bottom:1.5rem; align-items:center; }
        .date-range { display:flex; gap:.5rem; align-items:center; }
        .chart-container { height:400px; background:#f9fafb; border:1px solid #d1d5db; border-radius:.5rem; padding:1rem; }
        .summary-content {font-size: 0.95rem; line-height: 1.6;}.summary-row {display: flex; justify-content: space-between; padding: 0.5rem 0;
        border-bottom: 1px dashed #e5e7eb;}
        .summary-row:last-child {border-bottom: none;}
        .summary-label {font-weight: 600; color: #374151;}
        .summary-value {font-weight: 700; color: #10b981;}

        .type-list {display: flex; flex-direction: column; gap: 0.4rem; margin-left: 1rem;}
        .type-item { display: flex;justify-content: space-between; font-size: 0.9rem;}
        .type-name {color: #1f2937; text-transform: capitalize;}
        .type-count {font-weight: 600; color: #059669;}

       .sidebar-badge {position: absolute; top: 8px; right: 12px; background: #ef4444; color: white; font-size: 0.65rem; font-weight: 700;
       min-width: 18px; height: 18px; border-radius: 9px; display: flex; align-items: center; justify-content: center; padding: 0 4px;
        border: 2px solid #1e293b; box-shadow: 0 1px 3px rgba(0,0,0,0.3); }

        .table-wrapper {overflow-x: auto; margin-top: 1rem; border: 1px solid #e5e7eb; border-radius: .5rem; background: #fff;}
        .truncate { max-width: 0;overflow: hidden; text-overflow: ellipsis; white-space: nowrap;}

        @media (max-width:992px) {
          .dashboard-body { flex-direction:column; }
          .sidebar { width:100%; flex-direction:row; overflow-x:auto; padding:1rem; gap:.5rem; }
          .sidebar-btn { min-width:120px; justify-content:center; }
          .profile-card .profile-grid { grid-template-columns:1fr; text-align:center; }
          .profile-img { margin:0 auto; }
        }
        @media (max-width:600px) {
          .toolbar, .visualization-controls { flex-direction:column; align-items:stretch; }
          .data-table { font-size:.85rem; }
          .data-table th, .data-table td { padding:.5rem; }
          .protocol-form { grid-template-columns: 1fr; }
        }
      `}</style>
</div>
  );
}
