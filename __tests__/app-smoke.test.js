import { render, screen, waitFor } from '@testing-library/react-native';
import App from '../App';

test('App renders the roster after store init', async () => {
  render(<App />);
  await waitFor(() => screen.getByText('Malia Kahale'), { timeout: 8000 });
  screen.getByText('Noelani Akana');
}, 15000);
