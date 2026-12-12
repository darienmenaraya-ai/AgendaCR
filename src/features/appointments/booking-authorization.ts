type BusinessBookingAccess = {
  userId: string;
  businessOwnerId: string;
  isActiveStaffMember: boolean;
};

export function canRequestBusinessAppointment({
  userId,
  businessOwnerId,
  isActiveStaffMember,
}: BusinessBookingAccess): boolean {
  return userId !== businessOwnerId && !isActiveStaffMember;
}
