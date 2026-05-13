import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import jsQR from 'jsqr';
import jsPDF from 'jspdf';
import { Line, Bar, Pie } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { mockDevice, SERVICE_UUID, TEMPERATURE_UUID, PH_UUID } from '../lib/mock-ble';
import dynamic from 'next/dynamic';
import 'leaflet/dist/leaflet.css';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';

// Register Chart.js components
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend);

const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then((mod) => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then((mod) => mod.Popup), { ssr: false });

export default function Dashboard({ initialUser, initialSamples, initialQrCodes, initialSlots }) {
  const [user, setUser] = useState(initialUser || null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [qrError, setQrError] = useState('');
  const [bleError, setBleError] = useState('');
  const [shareError, setShareError] = useState('');
  const [shareSuccess, setShareSuccess] = useState('');
  const [notificationError, setNotificationError] = useState(''); 
  const [notifications, setNotifications] = useState([]); 
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    username: initialUser?.username || '',
    first_name: initialUser?.first_name || '',
    last_name: initialUser?.last_name || '',
    vu_id: initialUser?.vu_id || '',
    vu_email: initialUser?.vu_email || '',
    mobile_number: initialUser?.mobile_number || '',
    city: initialUser?.city || '',
    profile_picture: null,
  });
  const [formErrors, setFormErrors] = useState({});
  const [activeSection, setActiveSection] = useState('biologicalSamples');
  const [availableSlots, setAvailableSlots] = useState(initialSlots || []);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [hasReservation, setHasReservation] = useState(false);
  const [sampleFormData, setSampleFormData] = useState({
    sample_id: '',
    collected_at: '',
    time: '',
    type: '',
    geolocation: { latitude: '', longitude: '' },
    conditions: { pH: '', temperature: '' },
    notes: '',
  });
  const [sampleFormErrors, setSampleFormErrors] = useState({});
  const [samples, setSamples] = useState(initialSamples || []);
  const [isScanning, setIsScanning] = useState(false);
  const [isScreenshareScanning, setIsScreenshareScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [qrCodes, setQrCodes] = useState(initialQrCodes || []);
  const [isBLEScanning, setIsBLEScanning] = useState(false);
  const [bleDevices, setBleDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [sensorData, setSensorData] = useState({ temperature: null, pH: null });
  const [useMockBLE, setUseMockBLE] = useState(true);
  const [deviceIdMap, setDeviceIdMap] = useState({});
  const [autoUpdateConditions, setAutoUpdateConditions] = useState(false);
  const [chartType, setChartType] = useState('line');
  const [filterType, setFilterType] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [sharedLinks, setSharedLinks] = useState([]);
  const [protocols, setProtocols] = useState([]);
  const [protocolSearch, setProtocolSearch] = useState('');
  const [protocolFilterType, setProtocolFilterType] = useState('all');
  const [protocolSampleType, setProtocolSampleType] = useState('all');
  const [protocolError, setProtocolError] = useState('');
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const router = useRouter();

  // BLE UUIDs
  const serviceUUID = '0000181a-0000-1000-8000-00805f9b34fb';
  const temperatureUUID = '00002a6e-0000-1000-8000-00805f9b34fb';
  const pHUUID = '00002a6f-0000-1000-8000-00805f9b34fb';

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setError('Please login to view your dashboard');
      console.error('No token in localStorage');
      setTimeout(() => router.push('/login'), 1000);
      return;
    }

    const fetchUser = async () => {
      try {
        const res = await fetch('/api/profile', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Failed to fetch user profile');
        const data = await res.json();
        setUser({
          id: data.id,
          vu_id: data.vu_id,
          username: data.username || '',
          first_name: data.first_name || '',
          last_name: data.last_name || '',
          mobile_number: data.mobile_number || '',
          city: data.city || '',
          vu_email: data.vu_email || '',
          role: data.role || '',
          profile_picture: data.profile_picture || null,
        });
        setFormData({
          username: data.username || '',
          first_name: data.first_name || '',
          last_name: data.last_name || '',
          mobile_number: data.mobile_number || '',
          city: data.city || '',
          profile_picture: null,
        });
      } catch (err) {
        console.error('Fetch user error:', err.message);
        setError('Failed to fetch user profile: ' + err.message);
        localStorage.removeItem('token');
        setTimeout(() => router.push('/login'), 1000);
      }
    };

    const fetchSamples = async () => {
      try {
        const res = await fetch('/api/biological-samples', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.message || 'Failed to fetch samples');
        }
        const data = await res.json();
        const transformedSamples = data.samples.map(sample => {
          let geolocation = { latitude: '', longitude: '' };
          let conditions = { pH: '', temperature: '' };
          
          if (typeof sample.geolocation === 'string' && sample.geolocation.trim() !== '') {
            try {
              geolocation = JSON.parse(sample.geolocation);
              if (!geolocation.latitude || !geolocation.longitude) {
                console.warn(`Invalid geolocation structure for sample_id ${sample.sample_id}`);
                geolocation = { latitude: '', longitude: '' };
              }
            } catch (err) {
              console.warn(`Invalid geolocation JSON for sample_id ${sample.sample_id}:`, err.message);
            }
          } else if (sample.geolocation && typeof sample.geolocation === 'object') {
            geolocation = sample.geolocation;
          } else {
            console.warn(`Geolocation missing or invalid for sample_id ${sample.sample_id}`);
          }

          if (typeof sample.conditions === 'string' && sample.conditions.trim() !== '') {
            try {
              conditions = JSON.parse(sample.conditions);
              if (!conditions.pH || !conditions.temperature) {
                console.warn(`Invalid conditions structure for sample_id ${sample.sample_id}`);
                conditions = { pH: '', temperature: '' };
              }
            } catch (err) {
              console.warn(`Invalid conditions JSON for sample_id ${sample.sample_id}:`, err.message);
            }
          } else if (sample.conditions && typeof sample.conditions === 'object') {
            conditions = sample.conditions;
          } else {
            console.warn(`Conditions missing or invalid for sample_id ${sample.sample_id}`);
          }

          return {
            sample_id: sample.sample_id || '',
            collected_at: sample.collected_at || '',
            time: sample.time || '',
            type: sample.type || '',
            geolocation,
            conditions,
            notes: sample.notes || '',
          };
        });
        setSamples(transformedSamples);
        console.log('Samples fetched:', transformedSamples);
      } catch (err) {
        console.error('Fetch samples error:', err.message);
        setError('Failed to fetch biological samples: ' + err.message);
      }
    };

    const fetchQrCodes = async () => {
      try {
        const res = await fetch('/api/generate-qr', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.message || 'Failed to fetch QR codes');
        }
        const data = await res.json();
        console.log('QR codes fetched:', data.qrCodes);
        setQrCodes(data.qrCodes || []);
        setQrError('');
      } catch (err) {
        console.error('Fetch QR codes error:', err.message);
        setQrError('Failed to fetch QR codes: ' + err.message);
      }
    };

    const fetchAvailableSlots = async () => {
      try {
        const res = await fetch('/api/slots', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          const text = await res.text();
          console.error('Non-JSON response from /api/slots:', text);
          setError(`Failed to fetch available slots: Server returned invalid response (${res.status})`);
          return;
        }
        const data = await res.json();
        if (res.ok) {
          console.log('Available slots fetched:', data);
          setAvailableSlots(data.slots || []);
          if (!data.slots || data.slots.length === 0) {
            setError('No available slots');
          }
        } else {
          console.error('Slots fetch error:', data.message);
          setError(data.message || 'Failed to fetch available slots');
        }
      } catch (err) {
        console.error('Slots fetch error:', err.message);
        setError('Failed to fetch available slots: ' + err.message);
      }
    };

    const checkReservation = async () => {
      try {
        const res = await fetch(`/api/reservations/${user?.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok && data.reservations?.length > 0) {
          const hasConfirmed = data.reservations.some(
            (reservation) => reservation.status === 'confirmed'
          );
          setHasReservation(hasConfirmed);
        } else {
          setHasReservation(false);
        }
      } catch (err) {
        console.error('Reservation check error:', err.message);
        setHasReservation(false);
      }
    };

    fetchUser();
    fetchSamples();
    fetchQrCodes();
    fetchAvailableSlots();
    if (user?.id) checkReservation();
  }, [router, user?.id]);

  useEffect(() => {
    if (success || error || qrError || bleError) {
      const timer = setTimeout(() => {
        setSuccess('');
        setError('');
        setQrError('');
        setBleError('');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [success, error, qrError, bleError]);

  useEffect(() => {
    let stream = null;
    if (isScanning) {
      const startScanner = async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          scanQRCode();
        } catch (err) {
          console.error('Camera access error:', err.message);
          setError('Failed to access camera: ' + err.message);
          setIsScanning(false);
        }
      };
      startScanner();
      return () => {
        if (stream) stream.getTracks().forEach(track => track.stop());
      };
    } else if (isScreenshareScanning) {
      const startScreenshare = async () => {
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          scanQRCode();
        } catch (err) {
          console.error('Screenshare access error:', err.message);
          setError('Failed to access screenshare: ' + err.message);
          setIsScreenshareScanning(false);
        }
      };
      startScreenshare();
      return () => {
        if (stream) stream.getTracks().forEach(track => track.stop());
      };
    }
  }, [isScanning, isScreenshareScanning]);
   

useEffect(() => {
  if (success || error || qrError || bleError || shareError || shareSuccess) {
    const timer = setTimeout(() => {
      setSuccess('');
      setError('');
      setQrError('');
      setBleError('');
      setShareError('');
      setShareSuccess('');
    }, 3000);
    return () => clearTimeout(timer);
  }
}, [success, error, qrError, bleError, shareError, shareSuccess]);

  useEffect(() => {
  const token = localStorage.getItem('token');
  if (!token) {
    setError('Please login to view your dashboard');
    console.error('No token in localStorage');
    setTimeout(() => router.push('/login'), 1000);
    return;
  }

  const fetchUser = async () => {
  };

  const fetchSamples = async () => {
  };

  const fetchQrCodes = async () => {
  };

  const fetchAvailableSlots = async () => {
  };

  const checkReservation = async () => {
  };

const fetchSharedLinks = async () => {
      try {
        const res = await fetch('/api/shared-links', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.message || 'Failed to fetch shared links');
        }
        const data = await res.json();
        setSharedLinks(data.links || []);
      } catch (err) {
        console.error('Fetch shared links error:', err.message);
        setShareError('Failed to fetch shared links: ' + err.message);
      }
    };

    const fetchNotifications = async () => {
      try {
        const res = await fetch('/api/notifications', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.message || 'Failed to fetch notifications');
        }
        const data = await res.json();
        setNotifications(data || []);
        setNotificationError('');
      } catch (err) {
        console.error('Fetch notifications error:', err.message);
        setNotificationError('Failed to fetch notifications: ' + err.message);
      }
    };

    fetchUser();
    fetchSamples();
    fetchQrCodes();
    fetchAvailableSlots();
    fetchSharedLinks();
    fetchNotifications();
    if (user?.id) checkReservation();

    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [router, user?.id]);

    useEffect(() => {
    if (success || error || qrError || bleError || shareError || shareSuccess || notificationError) {
      const timer = setTimeout(() => {
        setSuccess('');
        setError('');
        setQrError('');
        setBleError('');
        setShareError('');
        setShareSuccess('');
        setNotificationError('');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [success, error, qrError, bleError, shareError, shareSuccess, notificationError]);

  const startBLEScan = async (retries = 3, retryDelay = 5000) => {
    setBleError('');
    setIsBLEScanning(true);

    if (typeof window === 'undefined') {
      setBleError('BLE scanning is not supported in this environment');
      setIsBLEScanning(false);
      return;
    }

    if (useMockBLE) {
      try {
        console.log('Using MockSensor for testing at', new Date().toLocaleString());
        console.log('Mock device:', mockDevice);
        setBleDevices((prev) => {
          if (prev.some((d) => d.id === mockDevice.id)) {
            console.log('Mock device already in list:', mockDevice.id);
            return prev;
          }
          return [...prev, mockDevice];
        });
        setIsBLEScanning(false);
        await registerBLEDevice(mockDevice);
        connectToBLEDevice(mockDevice);
      } catch (err) {
        console.error('Mock BLE scan error:', err);
        setBleError('Failed to initialize mock BLE device: ' + err.message);
        setIsBLEScanning(false);
      }
      return;
    }

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        if (!navigator.bluetooth) {
          throw new Error('Web Bluetooth API is not supported in this browser. Use Chrome 85+.');
        }
        console.log(`Starting BLE scan attempt ${attempt} at`, new Date().toLocaleString());
        const device = await navigator.bluetooth.requestDevice({
          filters: [{ name: 'MockSensor' }, { services: [serviceUUID] }],
          optionalServices: [serviceUUID],
        });
        console.log('Device found:', { name: device.name || 'Unnamed', id: device.id });
        setBleDevices((prev) => {
          if (prev.some((d) => d.id === device.id)) {
            console.log('Device already in list:', device.id);
            return prev;
          }
          return [...prev, device];
        });
        setIsBLEScanning(false);
        if (device.name === 'MockSensor') {
          await registerBLEDevice(device);
          connectToBLEDevice(device);
        }
        return;
      } catch (err) {
        console.error(`BLE scan attempt ${attempt} failed:`, err);
        if (err.name === 'NotAllowedError') {
          setBleError('Bluetooth permission denied. Please allow access in browser settings.');
          setIsBLEScanning(false);
          return;
        } else if (err.name === 'NotFoundError') {
          if (attempt === retries) {
            setBleError('No devices found after multiple attempts. Ensure MockSensor is advertising with service UUID 0000181a-0000-1000-8000-00805f9b34fb.');
            setIsBLEScanning(false);
          } else {
            console.log(`Retrying scan in ${retryDelay}ms...`);
            await new Promise(resolve => setTimeout(resolve, retryDelay));
          }
        } else {
          setBleError('Failed to scan BLE devices: ' + err.message);
          setIsBLEScanning(false);
          return;
        }
      }
    }
  };

  const registerBLEDevice = async (device) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setBleError('No authentication token found. Please log in again.');
        setTimeout(() => router.push('/login'), 2000);
        return;
      }
      const payload = {
        name: device.name || 'Unnamed Device',
        device_identifier: device.id,
        device_type: 'sensor',
        manufacturer: 'MockManufacturer',
        lab_id: null,
      };
      console.log('Registering BLE device with payload:', payload);
      const res = await fetch('/api/ble-devices', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to register BLE device');
      }
      const data = await res.json();
      console.log('BLE device registered:', data);
      setDeviceIdMap((prev) => ({
        ...prev,
        [device.id]: data.device_id,
      }));
    } catch (err) {
      console.error('Register BLE device error:', err.message);
      setBleError('Failed to register BLE device: ' + err.message);
    }
  };

  const connectToBLEDevice = async (device, retries = 5, retryDelay = 6000) => {
    setBleError('');
    setSelectedDevice(device);
    console.log('Connecting to device:', device);
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        console.log(`Connecting to ${device.name || device.id}, Attempt ${attempt}`);
        if (device.gatt.connected) {
          device.gatt.disconnect();
          console.log('Disconnected stale GATT connection');
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
        const connectPromise = device.gatt.connect();
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Connection timed out after 15s')), 15000);
        });
        const server = await Promise.race([connectPromise, timeoutPromise]);
        console.log('GATT server connected:', server.device.name);
        if (!server.connected) {
          throw new Error('GATT server not connected');
        }
        device.addEventListener('gattserverdisconnected', () => {
          console.log('Device disconnected:', device.name || device.id);
          setBleError('Device disconnected unexpectedly. Attempting to reconnect...');
          setTimeout(() => connectToBLEDevice(device), 2000);
        });
        const service = await server.getPrimaryService(serviceUUID);
        console.log('Service found:', serviceUUID);
        const temperatureChar = await service.getCharacteristic(temperatureUUID);
        const pHChar = await service.getCharacteristic(pHUUID);
        console.log('Characteristics found:', { temperatureUUID, pHUUID });
        if (!(temperatureChar.properties.read && temperatureChar.properties.notify)) {
          throw new Error('Temperature characteristic does not support Read or Notify');
        }
        if (!(pHChar.properties.read && pHChar.properties.notify)) {
          throw new Error('pH characteristic does not support Read or Notify');
        }
        const temperatureValue = await temperatureChar.readValue();
        const pHValue = await pHChar.readValue();
        const temperature = temperatureValue.getFloat32(0, true);
        const pH = pHValue.getFloat32(0, true);
        console.log('Initial readings:', { temperature, pH });
        setSensorData({ temperature, pH });

        if (autoUpdateConditions) {
          setSampleFormData((prev) => ({
            ...prev,
            conditions: {
              pH: pH.toFixed(1),
              temperature: temperature.toFixed(1),
            },
          }));
        }

        await temperatureChar.startNotifications();
        console.log('Temperature notifications started');
        temperatureChar.addEventListener('characteristicvaluechanged', (event) => {
          const value = event.target.value.getFloat32(0, true);
          console.log('Temperature updated:', value);
          setSensorData((prev) => ({ ...prev, temperature: value }));
          if (autoUpdateConditions) {
            setSampleFormData((prev) => ({
              ...prev,
              conditions: { ...prev.conditions, temperature: value.toFixed(1) },
            }));
          }
        });
        await pHChar.startNotifications();
        console.log('pH notifications started');
        pHChar.addEventListener('characteristicvaluechanged', (event) => {
          const value = event.target.value.getFloat32(0, true);
          console.log('pH updated:', value);
          setSensorData((prev) => ({ ...prev, pH: value }));
          if (autoUpdateConditions) {
            setSampleFormData((prev) => ({
              ...prev,
              conditions: { ...prev.conditions, pH: value.toFixed(1) },
            }));
          }
        });
        return;
      } catch (err) {
        console.error(`BLE connect attempt ${attempt} failed:`, err.name, err.message);
        if (attempt === retries) {
          setBleError(`Failed to connect to ${device.name || 'device'} after ${retries} attempts: ${err.message}`);
          setSelectedDevice(null);
        } else {
          console.log(`Retrying in ${retryDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
        }
      }
    }
  };

 const handleShareSample = async (sampleId) => {
  setShareError('');
  setShareSuccess('');
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      setShareError('No authentication token found. Please log in again.');
      setTimeout(() => router.push('/login'), 2000);
      return;
    }

    const payload = {
      resource_type: 'Sample',
      resource_id: sampleId,
      expires_at: null,
      allowed_emails: null,
    };

    const res = await fetch('/api/share-sample', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.message || 'Failed to generate shareable link');
    }

    const data = await res.json();
    setSharedLinks((prev) => [...prev, { sample_id: sampleId, token: data.token, created_at: data.created_at }]);
    setShareSuccess(`Link generated for sample ${sampleId}`);

    await sendNotification(
      0, 
      'sample_shared',
      `Sample Shared by ${user.username}`,
      `User ${user.username} (VU ID: ${user.vu_id}) shared sample with ID ${sampleId}.`,
      { sample_id: sampleId, user_id: user.id, share_token: data.token }
    );
  } catch (err) {
    console.error('Share sample error:', err.message);
    setShareError(err.message);
  }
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
    const res = await fetch('/api/save-report', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chartType,
        filterType,
        dateRange,
        chartData,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.message || 'Failed to save report');
    }

    const data = await res.json();
    setSuccess('Report saved successfully');

    await sendNotification(
      0, 
      'report_saved',
      `Report Saved by ${user.username}`,
      `User ${user.username} (VU ID: ${user.vu_id}) saved a report (ID: ${data.reportId}).`,
      { report_id: data.reportId, user_id: user.id }
    );

    return data.reportId;
  } catch (err) {
    console.error('Save report error:', err.message);
    setError('Failed to save report: ' + err.message);
  }
};

const handleExportReport = async () => {
  if (!user) {
    setError('User not logged in');
    return;
  }

  try {
    const filteredSamples = getFilteredSamples();
    if (filteredSamples.length === 0) {
      setError('No samples match the selected filters');
      return;
    }

    // Calculate summary statistics
    const averagePH = filteredSamples.reduce((sum, s) => sum + (parseFloat(s.conditions.pH) || 0), 0) / filteredSamples.length || 0;
    const averageTemp = filteredSamples.reduce((sum, s) => sum + (parseFloat(s.conditions.temperature) || 0), 0) / filteredSamples.length || 0;
    const typeCounts = filteredSamples.reduce((acc, s) => {
      acc[s.type] = (acc[s.type] || 0) + 1;
      return acc;
    }, {});
    const contaminatedCount = filteredSamples.filter(s => {
      const ph = parseFloat(s.conditions.pH);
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
    doc.text(`Generated by: ${user.first_name || 'N/A'} ${user.last_name || 'N/A'} (${user.vu_id || 'N/A'})`, 105, yOffset, { align: 'center' });
    yOffset += 10;
    doc.text(`Date: ${new Date().toLocaleDateString('en-GB')}`, 105, yOffset, { align: 'center' });
    yOffset += 10;
    doc.text('Powered by Virtual University', 105, yOffset, { align: 'center' });

    //profile picture
    if (user.profile_picture) {
      try {
        const response = await fetch(user.profile_picture);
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
      (s, index, self) =>
        s.geolocation.latitude &&
        s.geolocation.longitude &&
        self.findIndex(t => t.sample_id === s.sample_id) === index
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
          s.type,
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

    // Generate local reportId for filename
    const reportId = `local_${Date.now()}`;
    const fileName = `report_${user.vu_id}_${reportId}.pdf`;

    // Download PDF
    doc.save(fileName);
    setSuccess('Report exported successfully');
  } catch (err) {
    console.error('Export report error:', err.message, err.stack);
    setError('Failed to export report: ' + err.message);
  }
};

  const fetchBLEDataToForm = () => {
    if (sensorData.temperature !== null && sensorData.pH !== null) {
      setSampleFormData((prev) => ({
        ...prev,
        conditions: {
          pH: sensorData.pH.toFixed(1),
          temperature: sensorData.temperature.toFixed(1),
        },
      }));
      setSuccess('Field conditions updated from BLE sensor');
    } else {
      setBleError('No valid sensor data available');
    }
  };

  const saveReadingsToDB = async () => {
    console.log('saveReadingsToDB called with:', { selectedDevice, sensorData });
    if (!selectedDevice || !selectedDevice.id) {
      setBleError('No device selected or device ID is missing');
      return;
    }
    if (!sensorData || sensorData.temperature === null || sensorData.pH === null) {
      setBleError('Sensor data is incomplete: temperature or pH is missing');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setBleError('No authentication token found. Please log in again.');
        setTimeout(() => router.push('/login'), 2000);
        return;
      }
      const date = new Date();
      const recorded_at = date
        .toLocaleString('en-CA', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
        .replace(/,/, '')
        .replace(/(\d+)\/(\d+)\/(\d+) (\d+):(\d+):(\d+)/, '$3-$1-$2 $4:$5:$6');

      const payload = {
        device_identifier: selectedDevice.id,
        sample_id: sampleFormData.sample_id || null,
        user_id: user?.id || null,
        recorded_at,
        sensor_data: {
          temperature: sensorData.temperature,
          pH: sensorData.pH,
        },
        raw_payload: null,
      };
      console.log('Sending payload to /api/ble-readings:', payload);
      const res = await fetch('/api/ble-readings', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get('content-type');
      console.log('Response status:', res.status, 'Content-Type:', contentType);

      if (!res.ok) {
        let errorMessage = 'Unknown error';
        if (contentType && contentType.includes('application/json')) {
          const data = await res.json();
          errorMessage = data.message || `Failed to save readings (status ${res.status})`;
        } else {
          const text = await res.text();
          console.error('Non-JSON response from /api/ble-readings:', text.slice(0, 100));
          errorMessage = `Server returned non-JSON response (status ${res.status}): ${text.slice(0, 100)}...`;
        }
        throw new Error(errorMessage);
      }

      const data = await res.json();
      console.log('Response from /api/ble-readings:', { status: res.status, data });
      setSuccess('Sensor readings saved successfully');
    } catch (err) {
      console.error('Save readings error:', err.message, err.stack);
      setBleError(`Failed to save readings: ${err.message}`);
    }
  };

  const scanQRCode = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    const video = videoRef.current;

    const scan = () => {
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.height = video.videoHeight;
        canvas.width = video.videoWidth;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code) {
          handleQRScan(code.data);
          setIsScanning(false);
          setIsScreenshareScanning(false);
          video.srcObject.getTracks().forEach(track => track.stop());
        } else {
          requestAnimationFrame(scan);
        }
      } else {
        requestAnimationFrame(scan);
      }
    };
    requestAnimationFrame(scan);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setError('No file selected for QR code scan');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        canvas.width = img.width;
        canvas.height = img.height;
        context.drawImage(img, 0, 0, img.width, img.height);
        const imageData = context.getImageData(0, 0, img.width, img.height);
        const code = jsQR(imageData.data, img.width, img.height);
        if (code) {
          handleQRScan(code.data);
        } else {
          setError('No QR code found in the uploaded image');
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleQRScan = async (codeValue) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('No authentication token found. Please log in again.');
        setTimeout(() => router.push('/login'), 2000);
        return;
      }
      const res = await fetch('/api/sample-qr-scan', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code_value: codeValue }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to process QR scan');
      }
      const data = await res.json();
      console.log('QR scan result:', data);
      setSuccess('QR code scanned successfully');
      setScanResult(data);
    } catch (err) {
      console.error('QR scan error:', err.message);
      setError('Failed to process QR scan: ' + err.message);
    }
  };

  const validateSampleForm = () => {
    const errors = {};
    if (!sampleFormData.sample_id.trim()) errors.sample_id = 'Sample ID is required';
    if (!sampleFormData.collected_at) errors.collected_at = 'Collection date is required';
    if (!sampleFormData.time) errors.time = 'Collection time is required';
    if (!sampleFormData.type.trim()) errors.type = 'Sample type is required';
    if (!sampleFormData.conditions.pH) errors.pH = 'pH is required';
    if (!sampleFormData.conditions.temperature) errors.temperature = 'Temperature is required';
    if (sampleFormData.geolocation.latitude && isNaN(parseFloat(sampleFormData.geolocation.latitude))) {
      errors.latitude = 'Latitude must be a valid number';
    }
    if (sampleFormData.geolocation.longitude && isNaN(parseFloat(sampleFormData.geolocation.longitude))) {
      errors.longitude = 'Longitude must be a valid number';
    }
    if (sampleFormData.conditions.pH && isNaN(parseFloat(sampleFormData.conditions.pH))) {
      errors.pH = 'pH must be a valid number';
    }
    if (sampleFormData.conditions.temperature && isNaN(parseFloat(sampleFormData.conditions.temperature))) {
      errors.temperature = 'Temperature must be a valid number';
    }
    setSampleFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

 const handleAddSample = async (e) => {
  e.preventDefault();
  setError('');
  setSuccess('');
  setSampleFormErrors({});

  if (!validateSampleForm()) return;

  try {
    const token = localStorage.getItem('token');
    const collectedAt = new Date(sampleFormData.collected_at + 'T' + sampleFormData.time + ':00');
    if (isNaN(collectedAt.getTime())) {
      setError('Invalid collection date or time');
      return;
    }
    const payload = {
      sample_id: sampleFormData.sample_id,
      collected_at: collectedAt.toISOString(),
      time: sampleFormData.time,
      type: sampleFormData.type,
      geolocation: {
        latitude: sampleFormData.geolocation.latitude ? parseFloat(sampleFormData.geolocation.latitude) : '',
        longitude: sampleFormData.geolocation.longitude ? parseFloat(sampleFormData.geolocation.longitude) : '',
      },
      conditions: {
        pH: sampleFormData.conditions.pH ? parseFloat(sampleFormData.conditions.pH) : '',
        temperature: sampleFormData.conditions.temperature ? parseFloat(sampleFormData.conditions.temperature) : '',
      },
      notes: sampleFormData.notes,
    };
    const res = await fetch('/api/biological-samples', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.message || 'Failed to add sample');
    }
    const result = await res.json();
    setSuccess('Sample added successfully');
    setSamples([...samples, {
      sample_id: result.sample_id,
      collected_at: result.collected_at,
      time: result.time,
      type: result.type,
      geolocation: result.geolocation,
      conditions: result.conditions,
      notes: result.notes,
    }]);
    setSampleFormData({
      sample_id: '',
      collected_at: '',
      time: '',
      type: '',
      geolocation: { latitude: '', longitude: '' },
      conditions: { pH: '', temperature: '' },
      notes: '',
    });

    await sendNotification(
      'sample_added',
      `New Sample Added by ${user.username}`,
      `User ${user.username} (VU ID: ${user.vu_id}) added a new ${result.type} sample with ID ${result.sample_id}.`,
      { sample_id: result.sample_id, user_id: user.id }
    );

    const fetchQrCodes = async () => {
      try {
        const res = await fetch('/api/generate-qr', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Failed to fetch QR codes');
        const data = await res.json();
        setQrCodes(data.qrCodes || []);
        setQrError('');
      } catch (err) {
        console.error('Fetch QR codes error:', err.message);
        setQrError('Failed to fetch QR codes: ' + err.message);
      }
    };
    fetchQrCodes();
  } catch (err) {
    console.error('Add sample error:', err.message);
    setError('Failed to add sample: ' + err.message);
  }
};

  const validateForm = () => {
    const errors = {};
    if (!formData.username.trim()) errors.username = 'Username is required';
    if (!formData.first_name.trim()) errors.first_name = 'First name is required';
    if (!formData.last_name.trim()) errors.last_name = 'Last name is required';
    if (!formData.mobile_number.trim()) errors.mobile_number = 'Mobile number is required';
    if (!formData.city.trim()) errors.city = 'City is required';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleUpdateProfile = async (e) => {
  e.preventDefault();
  setError('');
  setSuccess('');
  setFormErrors({});

  if (!validateForm()) return;

  const data = new FormData();
  
  data.append('username', formData.username);
  data.append('first_name', formData.first_name);
  data.append('last_name', formData.last_name);
  data.append('mobile_number', formData.mobile_number);
  data.append('city', formData.city);
  data.append('vu_id', formData.vu_id);           
  data.append('vu_email', formData.vu_email);    
  data.append('role', formData.role);             

  if (formData.profile_picture && formData.profile_picture instanceof File) {
    data.append('profile_picture', formData.profile_picture);
  }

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
      setError(`Failed to update profile: Server returned invalid response (${res.status})`);
      return;
    }

    const result = await res.json();

    if (res.ok) {
      setSuccess('Profile updated successfully');
      setUser({
        ...user,
        ...result,
        username: result.username || user.username,
        vu_id: result.vu_id || user.vu_id,
        vu_email: result.vu_email || user.vu_email,
        role: result.role || user.role,
        profile_picture: result.profile_picture || user.profile_picture,
      });
      setEditing(false);
    } else {
      setError(result.message || 'Failed to update profile');
    }
  } catch (err) {
    console.error('Update profile fetch error:', err.message);
    setError('Failed to update profile: ' + err.message);
  }
};
  const handleFileChange = (e) => {
  const file = e.target.files[0];
  if (file) {
    setFormData({ ...formData, profile_picture: file });
  }
};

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

 const handleReserveSlot = async () => {
  if (!selectedSlot) {
    setError('Please select a slot to reserve');
    return;
  }

  setError('');
  setSuccess('');
  try {
    const token = localStorage.getItem('token');
    const res = await fetch('/api/reserve', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        slot_date: selectedSlot.date,
        slot_time: selectedSlot.time,
      }),
    });
    const contentType = res.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const text = await res.text();
      console.error('Non-JSON response from /api/reserve:', text);
      setError(`Failed to reserve slot: Server returned invalid response (${res.status})`);
      return;
    }
    const data = await res.json();
    console.log('Reserve slot response:', { status: res.status, data });
    if (res.ok) {
      setSuccess('Slot reserved successfully');
      setHasReservation(true);
      setAvailableSlots(availableSlots.filter(
        (slot) => !(slot.date === selectedSlot.date && slot.time === slot.time)
      ));
      setSelectedSlot(null);

      await sendNotification(
        0, 
        'slot_reserved',
        `Slot Reserved by ${user.username}`,
        `User ${user.username} (VU ID: ${user.vu_id}) reserved a slot for ${selectedSlot.date} at ${selectedSlot.time}.`,
        { slot_date: selectedSlot.date, slot_time: selectedSlot.time, user_id: user.id }
      );
    } else {
      setError(data.message || 'Failed to reserve slot');
    }
  } catch (err) {
    console.error('Reserve slot error:', err.message);
    setError('Failed to reserve slot: ' + err.message);
  }
};

  const handleRequestMobileLab = async () => {
  if (!hasReservation) {
    setError('You must have a confirmed reservation to request the Mobile Bio Lab');
    return;
  }

  try {
    const token = localStorage.getItem('token');
    const res = await fetch('/api/request-mobile-lab', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      setSuccess('Mobile Bio Lab requested successfully');

      await sendNotification(
        0, 
        'mobile_lab_requested',
        `Mobile Lab Requested by ${user.username}`,
        `User ${user.username} (VU ID: ${user.vu_id}) requested the Mobile Bio Lab.`,
        { user_id: user.id }
      );
    } else {
      setError(data.message || 'Failed to request Mobile Bio Lab');
    }
  } catch (err) {
    console.error('Request Mobile Bio Lab error:', err.message);
    setError('Failed to request Mobile Bio Lab: ' + err.message);
  }
};

  const handleDownloadPDF = async () => {
    if (!user) return;

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('User Dashboard - Mobile Bio Lab', 105, 20, { align: 'center' });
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
          doc.save(`dashboard_${user.vu_id}.pdf`);
          console.log('PDF downloaded:', { vu_id: user.vu_id });
        };
      } catch (err) {
        console.error('Image fetch error for PDF:', err.message);
        addProfileText(doc, yOffset);
        doc.save(`dashboard_${user.vu_id}.pdf`);
        console.log('PDF downloaded without image:', { vu_id: user.vu_id });
      }
    } else {
      addProfileText(doc, yOffset);
      doc.save(`dashboard_${user.vu_id}.pdf`);
      console.log('PDF downloaded without image:', { vu_id: user.vu_id });
    }
  };

  const addProfileText = (doc, yOffset) => {
    doc.text(`Username: ${user.username || 'N/A'}`, 20, yOffset);
    doc.text(`First Name: ${user.first_name || 'N/A'}`, 20, yOffset + 10);
    doc.text(`Last Name: ${user.last_name || 'N/A'}`, 20, yOffset + 20);
    doc.text(`VU ID: ${user.vu_id || 'N/A'}`, 20, yOffset + 30);
    doc.text(`Email: ${user.vu_email || 'N/A'}`, 20, yOffset + 40);
    doc.text(`Mobile: ${user.mobile_number || 'N/A'}`, 20, yOffset + 50);
    doc.text(`Role: ${user.role || 'N/A'}`, 20, yOffset + 60);
    doc.text(`City: ${user.city || 'N/A'}`, 20, yOffset + 70);
  };

  const getFilteredSamples = () => {
    let filtered = samples;
    if (filterType !== 'all') {
      filtered = filtered.filter(sample => sample.type === filterType);
    }
    if (dateRange.start && dateRange.end) {
      const startDate = new Date(dateRange.start);
      const endDate = new Date(dateRange.end);
      filtered = filtered.filter(sample => {
        const collectedDate = new Date(sample.collected_at);
        return collectedDate >= startDate && collectedDate <= endDate;
      });
    }
    return filtered;
  };

  const getChartData = () => {
    const filteredSamples = getFilteredSamples();
    const labels = filteredSamples.map(sample => new Date(sample.collected_at).toLocaleDateString());
    const uniqueLabels = [...new Set(labels)]; 

    if (chartType === 'line') {
      return {
        labels,
        datasets: [
          {
            label: 'pH',
            data: filteredSamples.map(sample => parseFloat(sample.conditions.pH) || 0),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.2)',
            fill: true,
          },
          {
            label: 'Temperature (°C)',
            data: filteredSamples.map(sample => parseFloat(sample.conditions.temperature) || 0),
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.2)',
            fill: true,
          },
        ],
      };
    } else if (chartType === 'bar') {
      const pHData = uniqueLabels.map(label => {
        const samplesOnDate = filteredSamples.filter(sample => new Date(sample.collected_at).toLocaleDateString() === label);
        const avgPH = samplesOnDate.reduce((sum, sample) => sum + (parseFloat(sample.conditions.pH) || 0), 0) / (samplesOnDate.length || 1);
        return avgPH;
      });
      const tempData = uniqueLabels.map(label => {
        const samplesOnDate = filteredSamples.filter(sample => new Date(sample.collected_at).toLocaleDateString() === label);
        const avgTemp = samplesOnDate.reduce((sum, sample) => sum + (parseFloat(sample.conditions.temperature) || 0), 0) / (samplesOnDate.length || 1);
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
    } else if (chartType === 'pie') {
      const types = ['soil', 'water', 'plant', 'biological fluids'];
      const typeCounts = types.map(type => filteredSamples.filter(sample => sample.type === type).length);

      return {
        labels: types,
        datasets: [
          {
            data: typeCounts,
            backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#ef4444'],
            hoverOffset: 20,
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


  async function getServerSideProps(context) {
  const { req } = context;
  const token = req.cookies.token || context.query.token || null;

  if (!token) {
    return {
      redirect: {
        destination: '/login',
        permanent: false,
      },
    };
  }

  try {
    const userRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!userRes.ok) throw new Error('Failed to fetch user profile');
    const userData = await userRes.json();

    const samplesRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/biological-samples`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!samplesRes.ok) throw new Error('Failed to fetch samples');
    const samplesData = await samplesRes.json();

    const qrRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/generate-qr`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!qrRes.ok) throw new Error('Failed to fetch QR codes');
    const qrData = await qrRes.json();

    const slotsRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/slots`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!slotsRes.ok) throw new Error('Failed to fetch slots');
    const slotsData = await slotsRes.json();

    return {
      props: {
        initialUser: {
          id: userData.id,
          vu_id: userData.vu_id,
          username: userData.username || '',
          first_name: userData.first_name || '',
          last_name: userData.last_name || '',
          mobile_number: userData.mobile_number || '',
          city: userData.city || '',
          vu_email: userData.vu_email || '',
          role: userData.role || '',
          profile_picture: userData.profile_picture || null,
        },
        initialSamples: samplesData.samples || [],
        initialQrCodes: qrData.qrCodes || [],
        initialSlots: slotsData.slots || [],
      },
    };
  } catch (error) {
    console.error('getServerSideProps error:', error.message);
    return {
      redirect: {
        destination: '/login',
        permanent: false,
      },
    };
  }
}

  const logout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  useEffect(() => {
    if (activeSection === 'protocols') {
      fetchProtocols();
    }
  }, [activeSection, protocolSearch, protocolFilterType, protocolSampleType]);

  const fetchProtocols = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) throw new Error('No token');
      let url = '/api/admin/protocols?';
      if (protocolSearch) url += `search=${encodeURIComponent(protocolSearch)}&`;
      if (protocolFilterType !== 'all') url += `filterType=${encodeURIComponent(protocolFilterType)}&`;
      if (protocolSampleType !== 'all') url += `sample_type=${encodeURIComponent(protocolSampleType)}&`; 
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch protocols');
      const data = await res.json();
      setProtocols(data);
      setProtocolError('');
    } catch (err) {
      console.error('Fetch protocols error:', err.message);
      setProtocolError('Failed to fetch protocols: ' + err.message);
    }
  };

  const fetchNotifications = async (isRead = null) => {
  try {
    const token = localStorage.getItem('token');
    const query = isRead !== null ? `?is_read=${isRead}` : '';
    const res = await fetch(`/api/notifications${query}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Failed to fetch notifications');
    const data = await res.json();
    setNotifications(data || []);
    setNotificationError('');
  } catch (err) {
    console.error('Fetch notifications error:', err.message);
    setNotificationError('Failed to fetch notifications: ' + err.message);
  }
};


  const sendNotification = async (type, title, body, data = {}) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setNotificationError('No token found for sending notification');
        console.error('No token found for sending notification');
        return;
      }

      const payload = {
        user_id: 0, 
        type,
        title,
        body,
        data,
      };

      const adminDashboardUrl = 'http://localhost:3000';
      const res = await fetch(`${adminDashboardUrl}/api/notifications`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        console.error('Failed to send notification:', data.message);
        setNotificationError('Failed to send notification: ' + (data.message || 'Unknown error'));
        return;
      }

      console.log('Notification sent successfully:', { type, title, body });
    } catch (err) {
      console.error('Send notification error:', err.message);
      setNotificationError('Failed to send notification: ' + err.message);
    }
  };

 const markNotificationAsRead = async (notificationId) => {
  try {
    const token = localStorage.getItem('token');
    const res = await fetch('/api/notifications', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ notificationId }),
    });
    if (!res.ok) throw new Error('Failed to mark notification as read');
    setNotifications((prev) =>
      prev.map((notif) =>
        notif.id === notificationId ? { ...notif, is_read: 1 } : notif
      )
    );
  } catch (err) {
    console.error('Mark notification error:', err.message);
    setNotificationError('Failed to mark notification as read: ' + err.message);
  }
};

  const renderNotifications = () => {
    return (
      <div className="card">
        <h2>Notifications</h2>
        {notificationError && <p className="error">{notificationError}</p>}
        {notifications.length === 0 ? (
          <p>No notifications available</p>
        ) : (
          <ul>
            {notifications.map((notification) => (
              <li
                key={notification.id}
                className={notification.is_read ? 'read' : 'unread'}
                onClick={() => !notification.is_read && markNotificationAsRead(notification.id)}
              >
                <strong>{notification.title}</strong>: {notification.body}
                <br />
                <small>{new Date(notification.created_at).toLocaleString()}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  if (!user) return (
    <div className="container">
      <div className="card">Loading...</div>
    </div>
  );

 return (
    <div className="dashboard-wrapper">
      <header className="dashboard-header">
        <h1 className="dashboard-title">VU Research Lab – User Portal</h1>
        <div className="header-actions">
          <span className="admin-greeting">Hi, {user.first_name || 'User'}</span>
          <button className="logout-btn" onClick={logout}>
            <i className="fas fa-sign-out-alt"></i> Logout
          </button>
        </div>
      </header>

      <div className="dashboard-body">
        <nav className="sidebar">
  {[
    { id: 'userProfile', icon: 'fa-user', label: 'Profile' },
    { id: 'reserveSlot', icon: 'fa-calendar-check', label: 'Reserve Slot' },
    { id: 'biologicalSamples', icon: 'fa-flask', label: 'Samples' },
    { id: 'qrScanner', icon: 'fa-qrcode', label: 'QR Scanner' },
    { id: 'qrGenerator', icon: 'fa-qrcode', label: 'QR Generator' },
    { id: 'bleConnect', icon: 'fa-bluetooth', label: 'BLE Connect' },
    { id: 'dataVisualization', icon: 'fa-chart-line', label: 'Analytics' },
    { id: 'protocols', icon: 'fa-book-open', label: 'Protocols' },
    {
      id: 'notifications',
      icon: 'fa-bell',
      label: 'Alerts',
      badge: notifications.filter(n => !n.is_read).length || null
    },
  ].map(item => (
    <button
      key={item.id}
      onClick={() => setActiveSection(item.id)}
      className={`sidebar-item ${activeSection === item.id ? 'active' : ''}`}
      style={{
        position: 'relative',
        width: '100%',
        padding: '1rem 1.5rem',
        background: activeSection === item.id ? '#10b981' : 'transparent',
        color: activeSection === item.id ? 'white' : '#cbd5e1',
        border: 'none',
        borderRadius: '12px',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        fontSize: '1.05rem',
        fontWeight: '600',
        transition: 'all 0.3s ease',
        cursor: 'pointer'
      }}
    >
      <i className={`fas ${item.icon}`}></i>
      <span>{item.label}</span>

      {item.badge > 0 && (
        <span style={{
          position: 'absolute',
          top: '12px',
          right: '18px',
          background: '#ef4444',
          color: 'white',
          fontSize: '0.8rem',
          fontWeight: '900',
          minWidth: '24px',
          height: '24px',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: '3px solid #1e293b',
          boxShadow: '0 0 20px rgba(239,68,68,0.8)',
          animation: 'ping 1.5s infinite'
        }}>
          {item.badge > 99 ? '99+' : item.badge}
        </span>
      )}
    </button>
  ))}
</nav>

        <main className="main-content">
          {error && <div className="msg error">{error}</div>}
          {success && <div className="msg success">{success}</div>}

          {activeSection === 'userProfile' && (
            <section className="card profile-card">
              <h2 className="section-title">User Profile</h2>
              <div className="profile-grid">
                {user.profile_picture && <img src={user.profile_picture} alt="Profile" className="profile-img" />}
                <div className="profile-details">
                  {[
                    ['Username', user.username],
                    ['First Name', user.first_name],
                    ['Last Name', user.last_name],
                    ['VU ID', user.vu_id],
                    ['Email', user.vu_email],
                    ['Mobile', user.mobile_number],
                    ['Role', user.role],
                    ['City', user.city],
                  ].map(([label, value]) => (
                    <p key={label}><strong>{label}:</strong> {value || '—'}</p>
                  ))}
                </div>
                <div className="profile-actions">
                  <button className="btn primary" onClick={() => setEditing(true)}>
                    <i className="fas fa-edit"></i> Edit Profile
                  </button>
                  <button className="btn export" onClick={handleDownloadPDF}>
                    <i className="fas fa-file-pdf"></i> Export PDF
                  </button>
                  <button className="btn delete" onClick={handleDeleteAccount}>
                    <i className="fas fa-trash"></i> Delete Account
                  </button>
                </div>
              </div>
            </section>
          )}

          {activeSection === 'reserveSlot' && (
            <section className="card">
              <h2 className="section-title">Reserve Bio Lab Slot</h2>
              <div className="slot-selection">
                <h3>Available Slots</h3>
                {availableSlots.length > 0 ? (
                  <ul className="slot-list">
                    {availableSlots.map((slot, index) => (
                      <li
                        key={index}
                        className={`slot-item ${selectedSlot?.date === slot.date && selectedSlot?.time === slot.time ? 'selected' : ''}`}
                        onClick={() => setSelectedSlot({ date: slot.date, time: slot.time })}
                      >
                        {slot.date} at {slot.time}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="empty">No available slots</p>
                )}
                <button className="btn primary full-width" onClick={handleReserveSlot} disabled={!selectedSlot}>
                  <i className="fas fa-calendar-check"></i> Reserve Selected Slot
                </button>
              </div>
            </section>
          )}

          {activeSection === 'biologicalSamples' && (
  <div className="card" style={{ padding: '2rem', borderRadius: '20px', boxShadow: '0 15px 40px rgba(0,0,0,0.1)', background: '#fff' }}>
    
    <h2 className="title" style={{ 
      fontSize: '2rem', 
      fontWeight: '800', 
      color: '#0f172a', 
      textAlign: 'left', 
      marginBottom: '2rem',
      paddingBottom: '1rem',
      borderBottom: '4px solid #10b981'
    }}>
      Biological Samples
    </h2>

    {shareError && <p className="error-message" style={{ background: '#fee2e2', color: '#b91c1c', padding: '1rem', borderRadius: '12px', textAlign: 'center', fontWeight: '600' }}>{shareError}</p>}
    {shareSuccess && <p className="success-message" style={{ background: '#ecfdf5', color: '#059669', padding: '1rem', borderRadius: '12px', textAlign: 'center', fontWeight: '600', border: '2px solid #10b981' }}>{shareSuccess}</p>}

    <form onSubmit={handleAddSample} style={{ background: '#f8fafc', padding: '2rem', borderRadius: '18px', marginBottom: '3rem', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
      
      <div className="form-group" style={{ marginBottom: '1.5rem' }}>
        <label style={{ fontWeight: '700', color: '#1e293b', display: 'block', marginBottom: '0.5rem' }}>Sample ID</label>
        <input
          type="text"
          id="sample_id"
          className="input"
          value={sampleFormData.sample_id}
          onChange={(e) => setSampleFormData({ ...sampleFormData, sample_id: e.target.value })}
          placeholder="e.g., SMP001"
          required
          style={{ width: '100%', padding: '1rem 1.2rem', borderRadius: '12px', border: '2px solid #e2e8f0', fontSize: '1.1rem' }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <div className="form-group">
          <label style={{ fontWeight: '700', color: '#1e293b', display: 'block', marginBottom: '0.5rem' }}>Collection Date</label>
          <input
            type="date"
            id="collected_at"
            className="input"
            value={sampleFormData.collected_at}
            onChange={(e) => setSampleFormData({ ...sampleFormData, collected_at: e.target.value })}
            required
            style={{ width: '100%', padding: '1rem', borderRadius: '12px', border: '2px solid #e2e8f0' }}
          />
        </div>
        <div className="form-group">
          <label style={{ fontWeight: '700', color: '#1e293b', display: 'block', marginBottom: '0.5rem' }}>Collection Time</label>
          <input
            type="time"
            id="time"
            className="input"
            value={sampleFormData.time}
            onChange={(e) => setSampleFormData({ ...sampleFormData, time: e.target.value })}
            required
            style={{ width: '100%', padding: '1rem', borderRadius: '12px', border: '2px solid #e2e8f0' }}
          />
        </div>
      </div>

      <div className="form-group" style={{ marginBottom: '1.5rem' }}>
        <label style={{ fontWeight: '700', color: '#1e293b', display: 'block', marginBottom: '0.5rem' }}>Sample Type</label>
        <select
          id="type"
          value={sampleFormData.type}
          onChange={(e) => setSampleFormData({ ...sampleFormData, type: e.target.value })}
          required
          style={{ width: '100%', padding: '1rem 1.2rem', borderRadius: '12px', border: '2px solid #e2e8f0', fontSize: '1.1rem', background: 'white' }}
        >
          <option value="">Select Type</option>
          <option value="soil">Soil</option>
          <option value="water">Water</option>
          <option value="plant">Plant</option>
          <option value="biological fluids">Biological Fluids</option>
        </select>
      </div>

      <div className="form-group" style={{ marginBottom: '1.5rem' }}>
        <label style={{ fontWeight: '700', color: '#1e293b', display: 'block', marginBottom: '0.5rem' }}>Geolocation</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <input type="number" step="any" placeholder="Latitude" className="input" value={sampleFormData.geolocation.latitude}
            onChange={(e) => setSampleFormData({ ...sampleFormData, geolocation: { ...sampleFormData.geolocation, latitude: e.target.value }})}
            style={{ padding: '1rem', borderRadius: '12px', border: '2px solid #e2e8f0' }}
          />
          <input type="number" step="any" placeholder="Longitude" className="input" value={sampleFormData.geolocation.longitude}
            onChange={(e) => setSampleFormData({ ...sampleFormData, geolocation: { ...sampleFormData.geolocation, longitude: e.target.value }})}
            style={{ padding: '1rem', borderRadius: '12px', border: '2px solid #e2e8f0' }}
          />
        </div>
      </div>

      <div className="form-group" style={{ marginBottom: '1.5rem' }}>
        <label style={{ fontWeight: '700', color: '#1e293b', display: 'block', marginBottom: '0.5rem' }}>Field Conditions</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <input type="number" step="any" placeholder="pH" className="input" value={sampleFormData.conditions.pH}
            onChange={(e) => setSampleFormData({ ...sampleFormData, conditions: { ...sampleFormData.conditions, pH: e.target.value }})}
            required style={{ padding: '1rem', borderRadius: '12px', border: '2px solid #10b981' }}
          />
          <input type="number" step="any" placeholder="Temperature (°C)" className="input" value={sampleFormData.conditions.temperature}
            onChange={(e) => setSampleFormData({ ...sampleFormData, conditions: { ...sampleFormData.conditions, temperature: e.target.value }})}
            required style={{ padding: '1rem', borderRadius: '12px', border: '2px solid #0ea5e9' }}
          />
        </div>

        {selectedDevice && selectedDevice.gatt.connected && (
          <div style={{ marginTop: '1rem', padding: '1rem', background: '#ecfdf5', borderRadius: '12px', border: '2px dashed #10b981', textAlign: 'center' }}>
            <label style={{ fontWeight: '600', color: '#059669' }}>
              <input type="checkbox" checked={autoUpdateConditions} onChange={() => setAutoUpdateConditions(!autoUpdateConditions)}
                style={{ marginRight: '10px', transform: 'scale(1.3)', accentColor: '#10b981' }}
              />
              Auto-update from BLE Sensor
            </label>
            <button type="button" onClick={fetchBLEDataToForm}
              style={{ marginLeft: '15px', padding: '0.7rem 1.2rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '50px', fontWeight: 'bold' }}>
              Fetch Live Data
            </button>
          </div>
        )}
      </div>

      <div className="form-group" style={{ marginBottom: '2rem' }}>
        <label style={{ fontWeight: '700', color: '#1e293b', display: 'block', marginBottom: '0.5rem' }}>Notes</label>
        <textarea
          id="notes"
          value={sampleFormData.notes}
          onChange={(e) => setSampleFormData({ ...sampleFormData, notes: e.target.value })}
          placeholder="Any additional observations..."
          rows={4}
          style={{ width: '100%', padding: '1.2rem', borderRadius: '12px', border: '2px solid #e2e8f0', fontSize: '1.1rem' }}
        />
      </div>

      <button type="submit" style={{
        width: '100%',
        padding: '1.4rem',
        fontSize: '1.3rem',
        fontWeight: '800',
        background: 'linear-gradient(135deg, #10b981, #059669)',
        color: 'white',
        border: 'none',
        borderRadius: '16px',
        boxShadow: '0 12px 30px rgba(16, 185, 129, 0.4)',
        transition: 'all 0.3s ease'
      }}>
        Add Sample
      </button>
    </form>
<h3 style={{ 
  fontSize: '1.9rem', 
  fontWeight: '800', 
  color: '#0f172a', 
  margin: '3.5rem 0 2rem',
  textAlign: 'center',
  paddingBottom: '1rem',
  borderBottom: '4px solid #10b981',
  background: 'linear-gradient(90deg, transparent, #ecfdf5, transparent)'
}}>
  Your Samples
</h3>

{samples.length > 0 ? (
  <div style={{ 
    display: 'grid', 
    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', 
    gap: '1.8rem',
    padding: '0.5rem'
  }}>
    {samples.map((sample, index) => (
      <div 
        key={index}
        style={{
          background: 'linear-gradient(135deg, #ffffff, #f8fafc)',
          border: '2px solid #e2e8f0',
          borderRadius: '20px',
          padding: '1.6rem',
          boxShadow: '0 12px 35px rgba(0,0,0,0.1)',
          transition: 'all 0.4s ease',
          position: 'relative',
          overflow: 'hidden'
        }}
        onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-10px)'}
        onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
      >
        <div style={{
          position: 'absolute',
          top: '12px',
          right: '12px',
          background: '#10b981',
          color: 'white',
          padding: '6px 14px',
          borderRadius: '50px',
          fontSize: '0.85rem',
          fontWeight: 'bold',
          boxShadow: '0 4px 15px rgba(16,185,129,0.4)'
        }}>
          {sample.type || 'Unknown'}
        </div>

        <h4 style={{
          margin: '0 0 1rem',
          fontSize: '1.4rem',
          fontWeight: '900',
          color: '#10b981',
          textAlign: 'center',
          background: '#ecfdf5',
          padding: '0.8rem',
          borderRadius: '14px'
        }}>
          {sample.sample_id}
        </h4>

        <div style={{ fontSize: '0.98rem', lineHeight: '1.8', color: '#475569' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
            <div>
              <strong>Date:</strong><br />
              {sample.collected_at ? new Date(sample.collected_at).toLocaleDateString() : 'N/A'}
            </div>
            <div>
              <strong>Time:</strong><br />
              {sample.time || 'N/A'}
            </div>
          </div>
<div style={{ fontSize: '1.1rem', lineHeight: '2' }}>
              <strong style={{ color: '#10b981' }}>Sample ID:</strong> {sample.sample_id}<br />
              <strong>Collected:</strong> {sample.collected_at ? new Date(sample.collected_at).toLocaleString() : 'N/A'} ({sample.time})<br />
              <strong>Type:</strong> <span style={{ background: '#ecfdf5', padding: '4px 12px', borderRadius: '50px', color: '#059669', fontWeight: 'bold' }}>{sample.type}</span><br />
              <strong>Geolocation:</strong> {sample.geolocation?.latitude || 'N/A'}, {sample.geolocation?.longitude || 'N/A'}<br />
              <strong>pH:</strong> {sample.conditions?.pH || 'N/A'} | <strong>Temp:</strong> {sample.conditions?.temperature || 'N/A'}°C<br />
              <strong>Notes:</strong> {sample.notes || '—'}
            </div>

          <div>
            <strong>Location:</strong><br />
            <small>
              {sample.geolocation?.latitude ? `${sample.geolocation.latitude}, ${sample.geolocation.longitude}` : 'Not recorded'}
            </small>
          </div>

          {sample.notes && (
            <div style={{ marginTop: '0.8rem', fontStyle: 'italic', color: '#64748b' }}>
              <strong>Note:</strong> {sample.notes}
            </div>
          )}
        </div>

        <button
          onClick={() => handleShareSample(sample.sample_id)}
          style={{
            marginTop: '1.5rem',
            width: '100%',
            padding: '1rem',
            fontSize: '1.1rem',
            fontWeight: 'bold',
            background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
            color: 'white',
            border: 'none',
            borderRadius: '16px',
            boxShadow: '0 10px 30px rgba(99,102,241,0.4)',
            transition: 'all 0.3s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px'
          }}
        >
          Share Sample
        </button>
      </div>
    ))}
  </div>
) : (
  <div style={{ textAlign: 'center', padding: '5rem 2rem', background: '#f8fafc', borderRadius: '20px', border: '3px dashed #cbd5e1' }}>
    <p style={{ fontSize: '1.5rem', color: '#94a3b8', margin: '1rem 0' }}>
      No samples added yet
    </p>
    <p style={{ color: '#64748b' }}>
      Start collecting your biological samples!
    </p>
  </div>
)}

    <h3 style={{ fontSize: '1.6rem', fontWeight: '700', color: '#0f172a', margin: '3rem 0 1.5rem' }}>Shared Sample Links</h3>
    {sharedLinks.length > 0 ? (
      <div style={{ display: 'grid', gap: '1rem' }}>
        {sharedLinks.map((link, index) => (
          <div key={index} style={{ background: '#fef3c7', padding: '1.2rem', borderRadius: '12px', border: '2px dashed #f59e0b' }}>
            <strong>{link.sample_id}</strong><br />
            <a href={`${window.location.origin}/shared/sample/${link.token}`} target="_blank" style={{ color: '#d97706', fontWeight: 'bold' }}>
              {`${window.location.origin}/shared/sample/${link.token}`}
            </a><br />
            <small style={{ color: '#92400e' }}>Created: {new Date(link.created_at).toLocaleString()}</small>
          </div>
        ))}
      </div>
    ) : (
      <p style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>No shared links yet</p>
    )}
  </div>
)}

          {activeSection === 'qrScanner' && (
            <section className="card">
              <h2 className="section-title">QR Code Scanner</h2>
              <div className="toolbar">
                <button className="btn primary" onClick={() => setIsScanning(true)} disabled={isScanning || isScreenshareScanning}>
                  <i className="fas fa-camera"></i> Webcam
                </button>
                <button className="btn secondary" onClick={() => setIsScreenshareScanning(true)} disabled={isScanning || isScreenshareScanning}>
                  <i className="fas fa-desktop"></i> Screenshare
                </button>
                <button className="btn secondary" onClick={() => fileInputRef.current?.click()} disabled={isScanning || isScreenshareScanning}>
                  <i className="fas fa-upload"></i> Upload Image
                </button>
                {(isScanning || isScreenshareScanning) && (
                  <button className="btn delete" onClick={() => { setIsScanning(false); setIsScreenshareScanning(false); }}>
                    <i className="fas fa-times"></i> Stop
                  </button>
                )}
              </div>
              {(isScanning || isScreenshareScanning) && <video ref={videoRef} className="scanner-video" />}
              {scanResult && (
                <div className="card">
                  <h3>Scan Result</h3>
                   <div className="scan-result">
                <h3>Scan Result</h3>
                <p><strong>Sample ID:</strong> {scanResult.sample_id || 'N/A'}</p>
                <p><strong>Scanned By:</strong> {scanResult.scanned_by || 'N/A'}</p>
                <p><strong>Code Value:</strong> {scanResult.code_value || 'N/A'}</p>
                <p><strong>Scanned At:</strong> {scanResult.scanned_at || 'N/A'}</p>
                <p><strong>Location:</strong> {scanResult.location || 'N/A'}</p>
                <p><strong>Notes:</strong> {scanResult.notes || 'N/A'}</p>
              </div>
                </div>
              )}
              <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept="image/*" />
              <canvas ref={canvasRef} style={{ display: 'none' }} />
            </section>
          )}

       {activeSection === 'qrGenerator' && (
  <section className="card">
    <h2 className="section-title">
      QR Code Generator
    </h2>

    {qrCodes.length > 0 ? (
      <div 
        className="qr-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',  
          gap: '1.8rem',
          padding: '1rem 0'
        }}
      >
        {qrCodes.map((qr, i) => (
          <div 
            key={i} 
            className="qr-card" 
            style={{ 
              padding: '1.4rem',
              borderRadius: '18px',
              boxShadow: '0 12px 35px rgba(0,0,0,0.12)',
              background: '#ffffff',
              textAlign: 'center',
              transition: 'all 0.3s ease',
              border: '1px solid #f1f5f9'
            }}
            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-8px)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
          >
            <h3 style={{ 
              color: '#0f172a', 
              fontWeight: '800', 
              marginBottom: '1rem',
              fontSize: '1.1rem',
              letterSpacing: '0.5px'
            }}>
              {qr.sample_id}
            </h3>
            
            <div style={{ 
              padding: '1rem', 
              background: '#f8fafc', 
              borderRadius: '14px', 
              display: 'inline-block',
              marginBottom: '1.2rem',
              boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.05)'
            }}>
              <img 
                src={qr.qrCode} 
                alt={`QR for ${qr.sample_id}`}
                style={{ 
                  width: '160px', 
                  height: '160px', 
                  borderRadius: '10px',
                  imageRendering: '-webkit-optimize-contrast'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'center' }}>
              <a 
                href={qr.qrCode} 
                download={`${qr.sample_id}_QR.png`}
                className="btn primary"
                style={{ 
                  padding: '0.75rem 1.2rem', 
                  fontSize: '0.95rem', 
                  borderRadius: '12px',
                  fontWeight: '600'
                }}
              >
                Download
              </a>

              <button 
                className="btn secondary"
                onClick={() => {
                  const win = window.open('', '_blank');
                  win.document.write(`
                    <!DOCTYPE html>
                    <html>
                      <head>
                        <title>${qr.sample_id} - QR Code</title>
                        <meta name="viewport" content="width=device-width, initial-scale=1">
                        <style>
                          body { 
                            margin:0; padding:50px 20px; background:#0f172a; 
                            display:flex; flex-direction:column; align-items:center;
                            font-family:'Segoe UI',sans-serif; color:white;
                          }
                          h1 { font-size:2.2rem; margin:20px 0 40px; }
                          img { 
                            max-width:92vw; max-height:75vh; 
                            border:10px solid white; border-radius:20px;
                            box-shadow:0 30px 80px rgba(0,0,0,0.6);
                          }
                          p { margin-top:40px; font-size:1.3rem; opacity:0.9; }
                        </style>
                      </head>
                      <body>
                        <h1>${qr.sample_id}</h1>
                        <img src="${qr.qrCode}" alt="QR Code" />
                        <p>Zoom kar ke scan karein ya right-click → Save image</p>
                      </body>
                    </html>
                  `);
                  win.document.close();
                }}
                style={{ 
                  padding: '0.75rem 1.2rem', 
                  fontSize: '0.95rem', 
                  borderRadius: '12px',
                  fontWeight: '600'
                }}
              >
                View
              </button>
            </div>
          </div>
        ))}
      </div>
    ) : (
      <div style={{ textAlign: 'center', padding: '4rem 2rem' }}>
        <i className="fas fa-qrcode" style={{ fontSize: '4rem', color: '#cbd5e1', marginBottom: '1.5rem' }}></i>
        <p style={{ color: '#64748b', fontSize: '1.3rem' }}>
          No QR codes generated yet.<br />
          <strong style={{ color: '#10b981' }}>Add samples first to generate QR codes!</strong>
        </p>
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
        <option value="biological fluids">Biological Fluids</option>
      </select>
    
      <button className="btn primary" onClick={handleSaveReport}>
        <i className="fas fa-save"></i> Save Report
      </button>
      <button className="btn export" onClick={handleExportReport}>
        <i className="fas fa-file-pdf"></i> Export PDF
      </button>
    </div>

    <div className="chart-container" style={{ height: '400px', margin: '2rem 0', position: 'relative' }}>
      {samples.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
          <p>No data available for chart</p>
        </div>
      ) : (
        <>
          {chartType === 'line' && <Line data={getChartData()} options={chartOptions} />}
          {chartType === 'bar' && <Bar data={getChartData()} options={chartOptions} />}
          {chartType === 'pie' && <Pie data={getChartData()} options={chartOptions} />}
        </>
      )}
    </div>

    <div className="summary-card" style={{ marginTop: '2rem', background: '#f0fdf4', padding: '1.5rem', borderRadius: '0.75rem', border: '2px solid #10b981' }}>
      <h3 style={{ margin: '0 0 1rem', color: '#0f172a' }}>Data Summary</h3>
      {(() => {
        const filtered = getFilteredSamples();
        const avgPH = filtered.length > 0
          ? (filtered.reduce((sum, s) => sum + (parseFloat(s.conditions.pH) || 0), 0) / filtered.length).toFixed(2)
          : '0.00';
        const avgTemp = filtered.length > 0
          ? (filtered.reduce((sum, s) => sum + (parseFloat(s.conditions.temperature) || 0), 0) / filtered.length).toFixed(1)
          : '0.0';
        const contaminated = filtered.filter(s => {
          const ph = parseFloat(s.conditions.pH);
          return !isNaN(ph) && (ph < 6.0 || ph > 8.0);
        }).length;

        return (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div><strong>Total Samples:</strong> {filtered.length}</div>
            <div><strong>Avg pH:</strong> {avgPH}</div>
            <div><strong>Avg Temp:</strong> {avgTemp}°C</div>
            <div><strong>Contaminated:</strong> <span style={{ color: contaminated > 0 ? '#ef4444' : '#10b981' }}>{contaminated}</span></div>
          </div>
        );
      })()}
    </div>

    <div className="map-container" style={{ height: '400px', marginTop: '2rem', borderRadius: '0.75rem', overflow: 'hidden', border: '2px solid #e2e8f0' }}>
      {samples.some(s => s.geolocation?.latitude && s.geolocation?.longitude) ? (
        <MapContainer center={[31.5204, 74.3587]} zoom={10} style={{ height: '100%', width: '100%' }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {samples.map((s, i) => (
            s.geolocation?.latitude && s.geolocation?.longitude && (
              <Marker key={i} position={[parseFloat(s.geolocation.latitude), parseFloat(s.geolocation.longitude)]}>
                <Popup>
                  <strong>{s.sample_id}</strong><br />
                  Type: {s.type}<br />
                  pH: {s.conditions.pH} | Temp: {s.conditions.temperature}°C
                </Popup>
              </Marker>
            )
          ))}
        </MapContainer>
      ) : (
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f9fafb', color: '#64748b' }}>
          <p>No geolocation data available</p>
        </div>
      )}
    </div>
  </section>
)}
{activeSection === 'bleConnect' && (
  <div className="card">
    <h2 className="title">Connect to BLE Device</h2>
    {bleError && <p className="error-message">{bleError}</p>}
    <div className="ble-container">
      <label style={{ marginBottom: '10px', display: 'block' }}>
        <input
          type="checkbox"
          checked={useMockBLE}
          onChange={() => setUseMockBLE(!useMockBLE)}
        />
        Use Mock BLE Device
      </label>

      <button
        className="button"
        onClick={() => startBLEScan()}
        disabled={isBLEScanning}
        style={{ 
          cursor: isBLEScanning ? 'not-allowed' : 'pointer',
          pointerEvents: 'auto' 
        }}
      >
        <i className="fas fa-search"></i> {isBLEScanning ? 'Scanning...' : 'Start BLE Scan'}
      </button>

      {bleDevices.length > 0 ? (
        <div className="ble-device-list">
          <h3>Available Devices</h3>
          <ul className="slot-list">
            {bleDevices.map((device, index) => (
              <li
                key={device.id || index}
                className={`slot-item ${selectedDevice?.id === device.id ? 'selected' : ''}`}
                onClick={() => {
                  registerBLEDevice(device);
                  connectToBLEDevice(device);
                }}
                style={{ 
                  cursor: 'pointer',
                  pointerEvents: 'auto' 
                }}
              >
                {device.name || 'Unnamed Device'} ({device.id?.slice(-12) || 'ID'})
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p>No devices found. Ensure MockSensor is advertising with service UUID 0000181a-0000-1000-8000-00805f9b34fb.</p>
      )}

      {selectedDevice && selectedDevice.gatt?.connected && (
        <div className="connection-status">
          <p><strong>Connected to:</strong> {selectedDevice.name || selectedDevice.id}</p>
        </div>
      )}

      {sensorData && (sensorData.temperature !== null || sensorData.pH !== null) && (
        <div className="sensor-data">
          <h3>Live Sensor Readings</h3>
          <p><strong>Temperature:</strong> {sensorData.temperature !== null ? sensorData.temperature.toFixed(1) : 'N/A'} °C</p>
          <p><strong>pH:</strong> {sensorData.pH !== null ? sensorData.pH.toFixed(1) : 'N/A'}</p>
          <button 
            className="button" 
            onClick={saveReadingsToDB}
            style={{ pointerEvents: 'auto' }}   
          >
            <i className="fas fa-save"></i> Save Readings
          </button>
        </div>
      )}
    </div>
  </div>
)}
{activeSection === 'notifications' && (
  <section className="card" style={{ padding: '2rem', borderRadius: '20px', boxShadow: '0 15px 40px rgba(0,0,0,0.1)' }}>
    
    <h2 className="section-title" style={{ 
      fontSize: '2rem', 
      fontWeight: '800', 
      color: '#0f172a',
      textAlign: 'center',
      paddingBottom: '1rem',
      borderBottom: '4px solid #10b981',
      marginBottom: '2rem'
    }}>
      Notifications
    </h2>

    {notifications.length === 0 ? (
      <p className="empty" style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8', fontSize: '1.3rem' }}>
        No notifications yet
      </p>
    ) : (
      <div className="notification-list" style={{ display: 'grid', gap: '1.3rem' }}>
        {notifications.map(n => (
          <div 
            key={n.id} 
            className={`notification-item ${n.is_read ? 'read' : 'unread'}`}
            onClick={() => !n.is_read && markNotificationAsRead(n.id)}
            style={{
              background: n.is_read ? '#f8fafc' : '#fff7ed',
              border: n.is_read ? '2px solid #e2e8f0' : '3px solid #fb923c',
              borderRadius: '18px',
              padding: '1.6rem',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              position: 'relative',
              boxShadow: '0 8px 25px rgba(0,0,0,0.06)'
            }}
          >
            {!n.is_read && (
              <span style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                width: '14px',
                height: '14px',
                background: '#ef4444',
                borderRadius: '50%',
                boxShadow: '0 0 20px rgba(239,68,68,0.9)',
                animation: 'ping 1.5s infinite'
              }}></span>
            )}

            <h3 style={{ margin: '0 0 0.8rem', fontSize: '1.3rem', fontWeight: '700', color: n.is_read ? '#1e293b' : '#c2410c' }}>
              {n.title}
            </h3>
            <p style={{ margin: '0 0 1rem', color: '#475569', lineHeight: '1.6' }}>
              {n.body}
            </p>
          
          </div>
        ))}
      </div>
    )}
  </section>
)}

          {activeSection === 'protocols' && (
            <section className="card">
              <h2 className="section-title">Search Protocols</h2>
              <div className="toolbar">
                <input type="text" className="search-input" placeholder="Search by title..." value={protocolSearch} onChange={e => setProtocolSearch(e.target.value)} />
                <select className="filter-select" value={protocolFilterType} onChange={e => setProtocolFilterType(e.target.value)}>
                  <option value="all">All Types</option>
                  <option value="DNA Analysis">DNA Analysis</option>
                  <option value="Environmental">Environmental</option>
                  <option value="Microbiology">Microbiology</option>
                </select>
                <button className="btn primary" onClick={fetchProtocols}>
                  <i className="fas fa-search"></i> Search
                </button>
              </div>
              {protocols.length > 0 ? (
                <div className="data-table-container">
                  <table className="data-table">
                    <thead>
                      <tr><th>Title</th><th>Experiment Type</th><th>Sample Type</th><th>Content</th></tr>
                    </thead>
                    <tbody>
                      {protocols.map((p, i) => (
                        <tr key={i}>
                          <td>{p.title}</td>
                          <td>{p.experiment_type || '—'}</td>
                          <td>{p.sample_type || '—'}</td>
                          <td className="protocol-content">{p.content}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="empty">No protocols found</p>
              )}
            </section>
          )}

        {editing && (
  <div className="modal-overlay">
    <div className="modal-box">
      <h2 className="modal-title">Edit Profile</h2>
      <form onSubmit={handleUpdateProfile} className="protocol-form">
        
        <div className="form-group">
          <label className="form-label">Username <span className="required">*</span></label>
          <input className="form-input" value={formData.username || ''} onChange={e => setFormData({ ...formData, username: e.target.value })} required />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">First Name <span className="required">*</span></label>
            <input className="form-input" value={formData.first_name || ''} onChange={e => setFormData({ ...formData, first_name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Last Name <span className="required">*</span></label>
            <input className="form-input" value={formData.last_name || ''} onChange={e => setFormData({ ...formData, last_name: e.target.value })} required />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">VU ID <span className="required">*</span></label>
            <input className="form-input" value={formData.vu_id || ''} onChange={e => setFormData({ ...formData, vu_id: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">VU Email <span className="required">*</span></label>
            <input className="form-input" type="email" value={formData.vu_email || ''} onChange={e => setFormData({ ...formData, vu_email: e.target.value })} required />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Mobile <span className="required">*</span></label>
            <input className="form-input" value={formData.mobile_number || ''} onChange={e => setFormData({ ...formData, mobile_number: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">City <span className="required">*</span></label>
            <input className="form-input" value={formData.city || ''} onChange={e => setFormData({ ...formData, city: e.target.value })} required />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Role <span className="required">*</span></label>
          <select 
          className="form-input" 
          value={formData.role} 
          onChange={e => setFormData({ ...formData, role: e.target.value })} 
          required >
          <option value="">Select Role</option>
          <option value="Student">Student</option>
          <option value="Researcher">Researcher</option>
          <option value="Technician">Technician</option>
          <option value="Admin">Admin</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">Profile Picture</label>
          <input type="file" className="form-input" accept="image/*" onChange={handleFileChange} />
          {user.profile_picture && !formData.profile_picture && (
            <p><small>Current: <img src={user.profile_picture} alt="Current" style={{width: '50px', height: '50px', borderRadius: '50%', marginTop: '5px'}} /></small></p>
          )}
        </div>

        <div className="modal-footer">
          <button type="submit" className="btn primary">Update</button>
          <button type="button" className="btn secondary" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </form>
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
        .search-input, .filter-select, .date-input { padding:.6rem 1rem; border:1px solid #d1d5db; border-radius:.5rem; font-size:.95rem; flex:1; min-width:200px; }
        .sub-section { margin-top:2rem; }
        .sub-section h3 { margin:0 0 .75rem; font-size:1.15rem; color:#1e293b; }

        .data-table { width:100%; border-collapse:collapse; font-size:.92rem; }
        .data-table th { background:#10b981; color:#fff; padding:.75rem 1rem; text-align:left; font-weight:600; }
        .data-table td { padding:.75rem 1rem; border-bottom:1px solid #e5e7eb; }
        .data-table tr:hover { background:#f8fafc; }
        .data-table .empty { text-align:center; color:#64748b; font-style:italic; padding:2rem; }
        .protocol-content { max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

        .btn { padding:.4rem .8rem; border:none; border-radius:.4rem; cursor:pointer; font-size:.9rem; display:inline-flex; align-items:center; gap:.4rem; transition:all .2s; }
        .btn.primary { background:#0f172a; color:#fff; }
        .btn.secondary { background:#64748b; color:#fff; }
        .btn.export { background:#10b981; color:#fff; }
        .btn.delete { background:#ef4444; color:#fff; }
        .btn.share { background:#8b5cf6; color:#fff; }
        .btn.mini { padding:.3rem .6rem; font-size:.8rem; }
        .btn.full-width { width:100%; padding:1rem; justify-content:center; font-size:1rem; }
        .btn:hover { transform:translateY(-1px); }
        .btn:disabled { opacity:0.6; cursor:not-allowed; transform:none; }

        .profile-card .profile-grid { display:grid; grid-template-columns:120px 1fr auto; gap:1.5rem; align-items:start; }
        .profile-img { width:120px; height:120px; border-radius:50%; object-fit:cover; border:4px solid #e5e7eb; }
        .profile-details p { margin:.4rem 0; }
        .profile-details strong { color:#0f172a; }
        .profile-actions { display:flex; gap:1rem; flex-wrap:wrap; justify-content:center; }

        .slot-list { list-style:none; padding:0; display:flex; flex-direction:column; gap:.75rem; max-height:300px; overflow-y:auto; }
        .slot-item { padding:1rem; background:#f9fafb; border:1px solid #d1d5db; border-radius:.5rem; cursor:pointer; transition:all .2s; }
        .slot-item:hover { background:#e0f2fe; border-color:#3b82f6; }
        .slot-item.selected { background:#d1fae5; border-color:#10b981; }

        .protocol-form { display:grid; gap:1.5rem; }
        .form-group { display:flex; flex-direction:column; gap:.5rem; }
        .form-row { display:grid; grid-template-columns:1fr 1fr; gap:1rem; }
        .form-label { font-size:.95rem; font-weight:600; color:#1e293b; }
        .required { color:#ef4444; }
        .form-input, .form-textarea { width:100%; padding:.75rem 1rem; border:1px solid #d1d5db; border-radius:.5rem; font-size:.95rem; background:#f9fafb; transition:border-color .2s; }
        .form-input:focus, .form-textarea:focus { outline:none; border-color:#10b981; box-shadow:0 0 0 3px rgba(16,185,129,.1); }
        .form-textarea { resize:vertical; min-height:120px; }

        .notification-list { display:flex; flex-direction:column; gap:1rem; }
        .notification-item { background:#f9fafb; border-radius:.5rem; padding:1rem; border:1px solid #d1d5db; position:relative; cursor:pointer; }
        .notification-item.unread { background:#e0f2fe; border-left:4px solid #3b82f6; }
        .notification-item h3 { margin:0 0 .5rem; font-size:1.1rem; color:#1e293b; }
        .notification-item p { margin:0; font-size:.95rem; color:#374151; }
        .notification-time { font-size:.85rem; color:#6b7280; margin-top:.5rem; display:block; }
        .unread-dot { position:absolute; top:1rem; right:1rem; width:10px; height:10px; background:#3b82f6; border-radius:50%; }

        .scanner-video { width:100%; max-width:500px; border-radius:.75rem; border:2px solid #d1d5db; margin:1rem 0; }

        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,.5); display:flex; align-items:center; justify-content:center; z-index:1000; }
        .modal-box { background:#fff; border-radius:.75rem; width:90%; max-width:600px; max-height:90vh; overflow-y:auto; padding:1.5rem; box-shadow:0 10px 30px rgba(0,0,0,.2); }
        .modal-title { margin:0 0 1rem; font-size:1.35rem; color:#0f172a; }
        .modal-footer { margin-top:1.5rem; display:flex; gap:1rem; justify-content:flex-end; }

        .visualization-controls { display:flex; gap:1rem; flex-wrap:wrap; margin-bottom:1.5rem; align-items:center; }
        .date-range { display:flex; gap:.5rem; align-items:center; }
        .chart-container { height:400px; background:#f9fafb; border:1px solid #d1d5db; border-radius:.5rem; padding:1rem; margin:1.5rem 0; }

        .data-table-container { overflow-x:auto; margin-top:1rem; }
.device-item {display: flex; align-items: center; gap: 1rem; padding: 1rem 1.5rem; background: #f8fafc; border: 2px solid #e2e8f0;
  border-radius: 0.75rem; margin-bottom: 1rem; transition: all 0.3s;}
.device-item:hover { border-color: #10b981; background: #f0fdf4; transform: translateY(-2px);}
.device-item.connected { border-color: #10b981; background: #f0fdf4; box-shadow: 0 0 15px rgba(16, 185, 129, 0.2);}
.status-connected {margin-left: auto; background: #10b981; color: white; padding: 0.4rem 0.8rem;
  border-radius: 1rem; font-size: 0.8rem; font-weight: bold;}

.status-available {margin-left: auto; color: #64748b; font-size: 0.85rem;}
.chart-container canvas {max-width: 100% !important; height: auto !important;}
.map-container .leaflet-container { height: 100% !important; width: 100% !important;}

.ble-container { max-width: 520px; margin: 0 auto; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;}
.ble-container .title {font-size: 1.75rem; font-weight: 700; color: #0f172a; text-align: center; margin-bottom: 2rem; padding-bottom: 1rem;
  border-bottom: 4px solid #10b981; display: flex; align-items: center; justify-content: center; gap: 12px;}

.ble-container .title i { color: #10b981; font-size: 2rem;}
.ble-container label { display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 1.15rem; font-weight: 600; color: #1e293b; margin: 1.5rem 0;}
.ble-container label input[type="checkbox"] { transform: scale(1.5); accent-color: #10b981; cursor: pointer;}

.ble-container button.button {width: 100%;  padding: 1.3rem 1.5rem; font-size: 1.2rem; font-weight: 700; color: white;
  background: linear-gradient(135deg, #10b981, #059669); border: none; border-radius: 16px; cursor: pointer; box-shadow: 0 10px 30px rgba(16, 185, 129, 0.35);
  transition: all 0.4s ease; display: flex; align-items: center; justify-content: center; gap: 14px; margin: 1.5rem 0;}

.ble-container button.button:hover:not(:disabled) {transform: translateY(-4px); box-shadow: 0 15px 40px rgba(16, 185, 129, 0.5);}
.ble-container button.button:disabled { background: #94a3b8; cursor: not-allowed; transform: none; box-shadow: none;}

.slot-list { list-style: none; padding: 0; margin: 1.5rem 0;}
.slot-item { background: #f8fafc; border: 2px solid #e2e8f0; border-radius: 16px; padding: 1.4rem 1.6rem; margin-bottom: 1rem;
transition: all 0.3s ease; cursor: pointer; display: flex; align-items: center; justify-content: space-between;}
.slot-item:hover { border-color: #10b981; transform: translateY(-3px); box-shadow: 0 10px 25px rgba(16, 185, 129, 0.15);}
.slot-item.selected { background: #ecfdf5; border: 3px solid #10b981;
box-shadow: 0 12px 30px rgba(16, 185, 129, 0.25); font-weight: bold;}

.connection-status { background: linear-gradient(135deg, #f0fdf4, #ecfdf5); border: 3px solid #10b981; border-radius: 20px;
  padding: 2rem; text-align: center; margin: 2rem 0; animation: pulse 2s infinite;}

@keyframes pulse {
  0%, 100% { box-shadow: 0 0 20px rgba(16, 185, 129, 0.3); }
  50% { box-shadow: 0 0 40px rgba(16, 185, 129, 0.6); }
}

.sensor-data .reading-grid { display: grid; grid-template-columns: 1fr 1fr;  gap: 1.5rem;margin: 2rem 0;}
.reading-card {background: white; border-radius: 20px; padding: 2rem; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,0.08); border: 2px solid transparent; transition: all 0.3s ease;}
.reading-card:nth-child(1) { border-color: #0ea5e9; background: #f0f9ff;}
.reading-card:nth-child(2) {border-color: #10b981; background: #f0fdf4;}
.big-reading {font-size: 3rem; font-weight: 900; margin: 0.5rem 0; color: #0f172a;}
.sensor-data button { width: 100%; padding: 1.5rem; font-size: 1.35rem; font-weight: 800; color: white; background: linear-gradient(135deg, #10b981, #059669); border: none;
  border-radius: 20px; cursor: pointer; box-shadow: 0 15px 40px rgba(16, 185, 129, 0.5); transition: all 0.4s ease; margin-top: 1.5rem; display: flex; align-items: center;
  justify-content: center; gap: 16px;}
.sensor-data button:hover {transform: translateY(-6px) scale(1.02); box-shadow: 0 20px 50px rgba(16, 185, 129, 0.7);}
.error-message {background: #fee2e2; color: #b91c1c; padding: 1.2rem; border-radius: 16px; text-align: center; font-weight: 600; border: 2px solid #fecaca; margin: 1rem 0;}

.ble-container p:last-child { background: #f1f5f9; color: #64748b; padding: 2rem; border-radius: 16px; text-align: center; font-style: italic; border: 2px dashed #cbd5e1;}
        @media (max-width:992px) {
          .dashboard-body { flex-direction:column; }
          .sidebar { width:100%; flex-direction:row; overflow-x:auto; padding:1rem; gap:.5rem; }
          .sidebar-btn { min-width:140px; justify-content:center; }
          .profile-card .profile-grid { grid-template-columns:1fr; text-align:center; }
          .profile-img { margin:0 auto; }
          .form-row { grid-template-columns:1fr; }
        }
        @media (max-width:600px) {
          .toolbar, .visualization-controls { flex-direction:column; align-items:stretch; }
          .data-table { font-size:.85rem; }
          .data-table th, .data-table td { padding:.5rem; }
        }
      `}</style>
    </div>
  );
}