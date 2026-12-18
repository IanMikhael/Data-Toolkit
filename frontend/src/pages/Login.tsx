import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { User, Lock, LogIn, Database, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  
  // STATE BARU: Untuk toggle hide/unhide password
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      await axios.post('/api/auth/login', { username, password });
      login();
      navigate('/');
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Username atau password salah';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-200/50 flex items-center justify-center p-4 md:p-8 font-sans">
      
      <div className="bg-white rounded-[2.5rem] shadow-2xl shadow-blue-900/10 flex flex-col md:flex-row w-full max-w-[1000px] h-auto md:h-[600px] p-4 gap-4">
        
        {/* KOLOM KIRI */}
        <div className="hidden md:flex flex-col relative w-1/2 rounded-[2rem] overflow-hidden bg-slate-900 p-10 justify-between group">
          <div 
            className="absolute inset-0 bg-cover bg-center opacity-50 mix-blend-overlay transition-transform duration-700 group-hover:scale-105"
            style={{ backgroundImage: "url('https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=2070')" }}
          ></div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/40 to-transparent"></div>

          <div className="relative z-10 flex justify-end">
            <div className="bg-white/10 backdrop-blur-md border border-white/20 p-3 rounded-2xl shadow-lg">
              <Database size={32} className="text-blue-400"/>
            </div>
          </div>

          <div className="relative z-10">
            <p className="text-blue-400 font-bold tracking-widest text-sm mb-3 uppercase">Welcome To</p>
            <h1 className="text-4xl lg:text-5xl font-extrabold mb-4 leading-[1.1] text-white">
              Data Toolkit <br/> Workspace
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed max-w-sm">
              Clean, Analyze, and Visualize your enterprise data seamlessly. Build tailored dashboards in minutes.
            </p>
          </div>
        </div>

        {/* KOLOM KANAN */}
        <div className="w-full md:w-1/2 flex flex-col justify-center px-6 sm:px-12 py-10 md:py-8 bg-white rounded-[2rem]">
          
          <div className="text-center mb-10">
            <h2 className="text-3xl font-black text-slate-800 tracking-tight">SIGN IN NOW</h2>
            <p className="text-slate-500 mt-2 text-sm font-medium">Silakan masuk ke portal Super Admin Anda</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5 max-w-sm mx-auto w-full">
            
            {/* Input Username */}
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within:text-blue-600 text-slate-400">
                <User size={18} />
              </div>
              <input
                type="text"
                placeholder="Username"
                className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-[1.25rem] text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/50 focus:border-blue-600 transition-all font-medium"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            {/* Input Password dengan Tombol Mata */}
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within:text-blue-600 text-slate-400">
                <Lock size={18} />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                // Tambahan pr-12 (padding-right) agar teks panjang tidak menabrak ikon mata
                className="w-full pl-11 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-[1.25rem] text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/50 focus:border-blue-600 transition-all font-medium"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button" // Wajib type="button" agar tidak memicu form submit saat diklik
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-blue-600 transition-colors focus:outline-none"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {/* Pesan Error */}
            {error && (
              <div className="bg-red-50 text-red-600 text-sm font-medium p-3 rounded-xl text-center border border-red-100 animate-in fade-in slide-in-from-top-2">
                {error}
              </div>
            )}

            {/* Tombol Login */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full disabled:opacity-60 bg-[#0F172A] hover:bg-blue-600 text-white font-bold py-4 rounded-[1.25rem] transition-all duration-300 shadow-lg hover:shadow-blue-600/30 flex justify-center items-center gap-2 mt-2 active:scale-[0.98]"
            >
              Sign In <LogIn size={18} />
            </button>
          </form>

          {/* Footer Opsional */}
          <div className="mt-12 text-center">
            <p className="text-slate-400 text-xs font-medium">
              &copy; 2026 RunDev Indonesia.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}