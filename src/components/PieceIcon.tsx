import React from 'react';
import { PieceId } from '../types';

interface PieceIconProps {
  id: PieceId;
  className?: string;
}

/** Crisp geometric architectural schematic thumbnails for the 16 Valheim-style kit pieces */
export const PieceIcon: React.FC<PieceIconProps> = ({ id, className = 'w-6 h-6' }) => {
  const stroke = 'currentColor';
  switch (id) {
    case 'floor_2x2':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M14 5L24 10.5L14 16L4 10.5L14 5Z" stroke={stroke} strokeWidth="1.6" />
          <path d="M4 10.5V14.5L14 20L24 14.5V10.5" stroke={stroke} strokeWidth="1.6" />
          <path d="M9 7.8L19 13.2M19 7.8L9 13.2" stroke={stroke} strokeWidth="1" opacity="0.5" />
        </svg>
      );
    case 'half_floor':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M10 8L22 14L17 17L5 11L10 8Z" stroke={stroke} strokeWidth="1.6" />
          <path d="M5 11V14.5L17 20.5L22 17.5V14" stroke={stroke} strokeWidth="1.6" />
        </svg>
      );
    case 'roof_angled':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M4 17L14 7L24 12L14 21L4 17Z" stroke={stroke} strokeWidth="1.6" />
          <path d="M9 12L19 16.5M14 7V21" stroke={stroke} strokeWidth="1" opacity="0.55" />
        </svg>
      );
    case 'stairs':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M5 21H10V17H14V13H18V9H23V21H5Z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'wall_flat':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <rect x="6" y="5" width="16" height="18" rx="1" stroke={stroke} strokeWidth="1.6" />
          <line x1="6" y1="11" x2="22" y2="11" stroke={stroke} strokeWidth="1.1" opacity="0.6" />
          <line x1="6" y1="18" x2="22" y2="18" stroke={stroke} strokeWidth="1.1" opacity="0.6" />
        </svg>
      );
    case 'wall_half':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <rect x="5" y="13" width="18" height="10" rx="1" stroke={stroke} strokeWidth="1.6" />
          <line x1="4" y1="13" x2="24" y2="13" stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case 'wall_door':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M6 23V5H22V23" stroke={stroke} strokeWidth="1.6" />
          <path d="M10 23V12L11.5 10.5H16.5L18 12V23" stroke={stroke} strokeWidth="1.6" />
          <line x1="11.5" y1="8" x2="16.5" y2="8" stroke={stroke} strokeWidth="1.6" />
        </svg>
      );
    case 'wall_window':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <rect x="6" y="5" width="16" height="18" rx="1" stroke={stroke} strokeWidth="1.6" />
          <rect x="9" y="9" width="10" height="8" stroke={stroke} strokeWidth="1.5" />
          <line x1="14" y1="9" x2="14" y2="17" stroke={stroke} strokeWidth="1.2" />
          <line x1="9" y1="12.5" x2="19" y2="12.5" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'wall_canted':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M8 23L6 15L9 7H19L22 15L20 23H8Z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <line x1="8" y1="15" x2="20" y2="15" stroke={stroke} strokeWidth="1.2" opacity="0.6" />
        </svg>
      );
    case 'wall_45':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M5 22L22 5V22H5Z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <line x1="12" y1="18" x2="19" y2="18" stroke={stroke} strokeWidth="1.2" opacity="0.6" />
          <line x1="15" y1="14.5" x2="19" y2="14.5" stroke={stroke} strokeWidth="1.2" opacity="0.6" />
        </svg>
      );
    case 'corner_rib':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <rect x="11" y="4" width="6" height="20" stroke={stroke} strokeWidth="1.6" />
          <line x1="9" y1="5" x2="19" y2="5" stroke={stroke} strokeWidth="2" />
          <line x1="9" y1="14" x2="19" y2="14" stroke={stroke} strokeWidth="1.5" />
          <line x1="9" y1="23" x2="19" y2="23" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'beam_trim':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <rect x="4" y="10" width="20" height="8" stroke={stroke} strokeWidth="1.6" />
          <line x1="4" y1="12.5" x2="24" y2="12.5" stroke={stroke} strokeWidth="1.1" opacity="0.65" />
          <line x1="4" y1="15.5" x2="24" y2="15.5" stroke={stroke} strokeWidth="1.1" opacity="0.65" />
        </svg>
      );
    case 'strut_buttress':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M8 23V5H13L21 23H8Z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <line x1="8" y1="16" x2="17" y2="16" stroke={stroke} strokeWidth="1.2" opacity="0.6" />
        </svg>
      );
    case 'awning_louver':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M5 10L23 15V19L5 14V10Z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <line x1="5" y1="7" x2="5" y2="21" stroke={stroke} strokeWidth="1.8" />
          <line x1="10" y1="11.5" x2="10" y2="15.5" stroke={stroke} strokeWidth="1.2" />
          <line x1="15" y1="13" x2="15" y2="17" stroke={stroke} strokeWidth="1.2" />
          <line x1="19.5" y1="14" x2="19.5" y2="18" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'prop_crate':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <rect x="6" y="8" width="16" height="13" rx="1.5" stroke={stroke} strokeWidth="1.6" />
          <line x1="6" y1="12" x2="22" y2="12" stroke={stroke} strokeWidth="1.4" />
          <line x1="11" y1="8" x2="11" y2="21" stroke={stroke} strokeWidth="1.2" opacity="0.65" />
          <line x1="17" y1="8" x2="17" y2="21" stroke={stroke} strokeWidth="1.2" opacity="0.65" />
        </svg>
      );
    case 'prop_terminal':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <rect x="8" y="5" width="12" height="9" rx="1" stroke={stroke} strokeWidth="1.6" />
          <path d="M7 14H21L19 18H9L7 14Z" stroke={stroke} strokeWidth="1.4" />
          <path d="M10 18V23H18V18" stroke={stroke} strokeWidth="1.6" />
          <line x1="11" y1="9.5" x2="17" y2="9.5" stroke={stroke} strokeWidth="1.4" />
        </svg>
      );
    case 'prop_beacon':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className}>
          <path d="M10 23L11.5 14H16.5L18 23H10Z" stroke={stroke} strokeWidth="1.6" />
          <rect x="11.5" y="8" width="5" height="6" stroke={stroke} strokeWidth="1.6" />
          <path d="M10 8L14 4.5L18 8H10Z" stroke={stroke} strokeWidth="1.5" />
        </svg>
      );
  }
};
