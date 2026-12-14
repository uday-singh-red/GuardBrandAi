import React from 'react';
import CreatorView from '../pages/CreaterView';
import AdminView from '../pages/AdminView';
import GuidelineUploadView from '../pages/GuidelineUploadView';

export default function DashboardPage({ activeTab = 'creator' }) {
  return (
    <div className="dashboard-page">
      <main className="main-content">
        {activeTab === 'creator' && <CreatorView />}
        {activeTab === 'admin' && <AdminView />}
        {activeTab === 'guidelines' && <GuidelineUploadView />}
      </main>
    </div>
  );
}