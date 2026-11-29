export const settings = {
  payoutMethod: "mpesa",
  payoutDetails: {
    mpesa: {
      label: "Demo M-Pesa wallet",
      maskedValue: "+254 ••• ••• 678",
    },
    bank: {
      label: "Demo bank account",
      maskedValue: "Sample Bank · ending 7421",
    },
  },
  notifications: {
    referralOrders: true,
    commissionStatus: true,
    newPromotions: true,
    announcements: false,
  },
  privacy: {
    directoryProfile: true,
    showEmailToMerchants: false,
  },
};
