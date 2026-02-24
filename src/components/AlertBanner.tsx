import type { FC } from "react";

import type { AlertMessage } from "@/hooks/usePaymentsDashboard";

export type AlertBannerProps = {
  alert: AlertMessage;
};

export const AlertBanner: FC<AlertBannerProps> = ({ alert }) => {
  if (!alert) {
    return null;
  }

  return (
    <div className={`alert ${alert.type}`} role="status">
      {alert.text}
    </div>
  );
};
