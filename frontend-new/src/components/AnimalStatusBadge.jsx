import React from 'react';

const STATUS_STYLES = {
  healthy: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  recovered: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  pregnant: 'bg-violet-100 text-violet-900 border-violet-300',
  vaccination_due: 'bg-amber-100 text-amber-900 border-amber-300',
  sick: 'bg-orange-100 text-orange-900 border-orange-300',
  under_treatment: 'bg-orange-100 text-orange-900 border-orange-300',
  urgent_attention: 'bg-rose-100 text-rose-900 border-rose-300',
  sold: 'bg-stone-200 text-slate-800 border-stone-300',
  deceased: 'bg-slate-200 text-slate-800 border-slate-400'
};

const STATUS_LABELS = {
  healthy: 'Healthy',
  recovered: 'Recovered',
  pregnant: 'Pregnant',
  vaccination_due: 'Vaccination Due',
  sick: 'Sick',
  under_treatment: 'Under Treatment',
  urgent_attention: 'Urgent Attention Required',
  sold: 'Sold',
  deceased: 'Deceased'
};

export default function AnimalStatusBadge({ status = 'healthy' }) {
  const cls = STATUS_STYLES[status] || STATUS_STYLES.healthy;
  const label = STATUS_LABELS[status] || status;

  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${cls}`}>
      {label}
    </span>
  );
}
