import { AnimatePresence } from 'framer-motion';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CinemaAtmosphere, Navbar } from './components/ui.jsx';
import { useAuth } from './AuthContext.jsx';
import Home from './pages/Home.jsx';
import Movie from './pages/Movie.jsx';
import Seats from './pages/Seats.jsx';
import Bookings from './pages/Bookings.jsx';
import Auth from './pages/Auth.jsx';
import Admin from './pages/Admin.jsx';
import Theatres from './pages/Theatres.jsx';

const Private = ({ children }) => {
  const { user } = useAuth();
  const loc = useLocation();
  return user ? children : <Navigate to="/login" state={{ from: loc.pathname }} replace />;
};

const AdminOnly = ({ children }) => {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  return user.role === 'admin' ? children : <Navigate to="/" replace />;
};

export default function App() {
  const loc = useLocation();
  return (
    <>
      <CinemaAtmosphere />
      <Navbar />
      <AnimatePresence mode="wait">
        <Routes location={loc} key={loc.pathname}>
          <Route path="/" element={<Home />} />
          <Route path="/movie/:id" element={<Movie />} />
          <Route path="/theatres" element={<Theatres />} />
          <Route path="/book/:showId" element={<Private><Seats /></Private>} />
          <Route path="/bookings" element={<Private><Bookings /></Private>} />
          <Route path="/admin" element={<AdminOnly><Admin /></AdminOnly>} />
          <Route path="/login" element={<Auth />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </AnimatePresence>
    </>
  );
}
