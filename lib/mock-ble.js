const { WebBluetoothMock, DeviceMock } = require('web-bluetooth-mock');

const SERVICE_UUID = '0000181a-0000-1000-8000-00805f9b34fb';
const TEMPERATURE_UUID = '00002a6e-0000-1000-8000-00805f9b34fb';
const PH_UUID = '00002a6f-0000-1000-8000-00805f9b34fb';

const BASE_TEMPERATURE_VALUE = 25.5;
const BASE_PH_VALUE = 7.0;

const getRandomValue = (base, range) => base + (Math.random() * range - range / 2);

const mockDevice = new DeviceMock('MockSensor', [SERVICE_UUID]);
mockDevice.id = 'mock-device-id';
mockDevice.name = 'MockSensor';

mockDevice.gatt = {
  connect: () =>
    Promise.resolve({
      connected: true,
      device: mockDevice,
      getPrimaryService: (uuid) =>
        Promise.resolve({
          getCharacteristic: (charUuid) => {
            if (charUuid === TEMPERATURE_UUID) {
              return Promise.resolve({
                properties: { read: true, notify: true },
                readValue: () =>
                  Promise.resolve(
                    new DataView(new Float32Array([getRandomValue(BASE_TEMPERATURE_VALUE, 2)]).buffer)
                  ),
                startNotifications: () => Promise.resolve(),
                addEventListener: (event, callback) => {
                  if (event === 'characteristicvaluechanged') {
                    setInterval(() => {
                      callback({
                        target: {
                          value: new DataView(
                            new Float32Array([getRandomValue(BASE_TEMPERATURE_VALUE, 2)]).buffer
                          ),
                        },
                      });
                    }, 5000);
                  }
                },
              });
            } else if (charUuid === PH_UUID) {
              return Promise.resolve({
                properties: { read: true, notify: true },
                readValue: () =>
                  Promise.resolve(
                    new DataView(new Float32Array([getRandomValue(BASE_PH_VALUE, 0.5)]).buffer)
                  ),
                startNotifications: () => Promise.resolve(),
                addEventListener: (event, callback) => {
                  if (event === 'characteristicvaluechanged') {
                    setInterval(() => {
                      callback({
                        target: {
                          value: new DataView(
                            new Float32Array([getRandomValue(BASE_PH_VALUE, 0.5)]).buffer
                          ),
                        },
                      });
                    }, 5000);
                  }
                },
              });
            }
            return Promise.reject(new Error('Characteristic not found'));
          },
        }),
      disconnect: () => {
        console.log('Mock device disconnected');
      },
    }),
  connected: false,
};

const mockBluetooth = new WebBluetoothMock([mockDevice]);

mockBluetooth.requestDevice = async (options) => {
  const device = mockDevice;
  if (
    options.filters.some(
      (filter) => filter.name === 'MockSensor' || filter.services?.includes(SERVICE_UUID)
    )
  ) {
    return Promise.resolve(device);
  }
  return Promise.reject(new Error('No matching device found'));
};

console.log('MockSensor initialized with id:', mockDevice.id, 'name:', mockDevice.name);

module.exports = { mockDevice, mockBluetooth, SERVICE_UUID, TEMPERATURE_UUID, PH_UUID };