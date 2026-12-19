import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PublicExperience } from './components/PublicExperience';
import { AdminDashboard } from './components/admin/AdminDashboard';

export function App() {
  const base = import.meta.env.BASE_URL || '/';

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter basename={base}>
        <Routes>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/for/:slug/:chapter" element={<PublicExperience />} />
          <Route path="/for/:slug" element={<PublicExperience />} />
          <Route path="/love/:slug/:chapter" element={<PublicExperience />} />
          <Route path="/love/:slug" element={<PublicExperience />} />
          <Route path="*" element={<PublicExperience />} />
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
