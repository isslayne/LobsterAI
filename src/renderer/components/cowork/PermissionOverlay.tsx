import React from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { coworkService } from '../../services/cowork';
import type { CoworkPermissionResult } from '../../types/cowork';
import PermissionModal from './PermissionModal';

const PermissionOverlay: React.FC = () => {
  const pendingPermissions = useSelector((state: RootState) => state.cowork.pendingPermissions);
  const permission = pendingPermissions[0] ?? null;

  const handleRespond = async (result: CoworkPermissionResult) => {
    if (!permission) return;
    await coworkService.respondToPermission(permission.requestId, result);
  };

  if (!permission) return null;

  return <PermissionModal permission={permission} onRespond={handleRespond} />;
};

export default PermissionOverlay;
