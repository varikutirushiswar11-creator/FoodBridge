import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  Truck,
  Utensils,
} from 'lucide-react';
import { FoodBridgeLogo } from '../../components/common/FoodBridgeLogo';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types';

export const WelcomePage: React.FC = () => {
  const navigate = useNavigate();
  const { db, quickSwitchDemoRole, isLiveSupabase } = useAuth();

  const totalMeals = db.donations.reduce((acc, d) => acc + d.estimated_servings, 0);
  const completedCount = db.donations.filter((d) => d.status === 'COMPLETED').length;

  const handleDemoEnter = (email: string, role: UserRole) => {
    quickSwitchDemoRole(email);
    const routeMap: Record<UserRole, string> = {
      DONOR: '/donor',
      NGO: '/ngo',
      VOLUNTEER: '/volunteer',
      ADMIN: '/admin',
    };
    navigate(routeMap[role]);
  };

  return (
    <div className="min-h-screen bg-[#F7FAF8] flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-[#E4EBE5] px-4 sm:px-8 py-4 flex items-center justify-between">
        <FoodBridgeLogo size="md" />
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/login')}
            className="px-4 py-2 text-sm font-semibold text-[#075C27] hover:bg-[#E6F5E9] rounded-xl transition-colors"
          >
            Sign In
          </button>
          <button
            onClick={() => navigate('/register')}
            className="fb-btn-primary px-4 py-2 text-sm"
          >
            Get Started
          </button>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-14">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E6F5E9] text-[#075C27] text-xs font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI-Powered Food Surplus Redistribution</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-[#17231B] leading-tight tracking-tight">
              Bridge the gap between{' '}
              <span className="text-[#168A36]">surplus food</span> and communities in need.
            </h1>
            <p className="text-[#68746C] text-base sm:text-lg mt-4 leading-relaxed">
              FoodBridge connects restaurants, hotels, and event organisers with verified NGOs and
              local volunteers — featuring AI food recognition, real-time tracking, and OTP-verified
              deliveries.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/register')}
                className="fb-btn-primary px-6 py-3 text-sm inline-flex items-center gap-2"
              >
                <span>Join FoodBridge</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigate('/login')}
                className="fb-btn-secondary px-6 py-3 text-sm"
              >
                Sign In to Account
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-8 pt-6 border-t border-[#E4EBE5]">
              <div>
                <p className="text-2xl font-bold text-[#075C27]">{totalMeals}+</p>
                <p className="text-xs text-[#68746C]">Meals Tracked</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#075C27]">
                  {db.ngoProfiles.filter((n) => n.verification_status === 'VERIFIED').length}
                </p>
                <p className="text-xs text-[#68746C]">Verified NGOs</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#075C27]">{completedCount}</p>
                <p className="text-xs text-[#68746C]">Completed Deliveries</p>
              </div>
            </div>
          </motion.div>

          {/* Four Role Cards */}
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              {
                role: 'DONOR' as UserRole,
                title: 'Donor App',
                desc: 'Restaurants, hotels & caterers post surplus food with AI image recognition.',
                icon: Utensils,
                email: 'donor@greenleaf.org',
              },
              {
                role: 'NGO' as UserRole,
                title: 'NGO App',
                desc: 'Verified shelters & trusts browse nearby food and accept donations.',
                icon: Building2,
                email: 'ngo@hopehaven.org',
              },
              {
                role: 'VOLUNTEER' as UserRole,
                title: 'Volunteer App',
                desc: 'Accept pickup tasks, navigate via OpenStreetMap, and verify OTP.',
                icon: Truck,
                email: 'volunteer@foodbridge.org',
              },
              {
                role: 'ADMIN' as UserRole,
                title: 'Admin Console',
                desc: 'Verify NGO documents, monitor donations, and view live analytics.',
                icon: ShieldCheck,
                email: 'admin@foodbridge.org',
              },
            ].map((card) => (
              <div key={card.role} className="fb-card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#E6F5E9] text-[#168A36] flex items-center justify-center mb-3">
                    <card.icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-[#17231B] text-base">{card.title}</h2>
                  <p className="text-xs text-[#68746C] mt-1 leading-relaxed">{card.desc}</p>
                </div>
                {!isLiveSupabase && (
                  <button
                    onClick={() => handleDemoEnter(card.email, card.role)}
                    className="fb-btn-secondary w-full py-2 text-xs flex items-center justify-center gap-1.5"
                  >
                    <HeartHandshake className="w-3.5 h-3.5" />
                    <span>Launch {card.role} Demo</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};
