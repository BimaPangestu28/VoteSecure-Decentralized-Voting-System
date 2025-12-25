"use client";

import { useState } from "react";
import { useRouter } from "expo-router";
import {
  User,
  Lock,
  Wallet,
  Shield,
  Fingerprint,
  Key,
  FileText,
  ScrollText,
  LogOut,
  ChevronRight,
  Check,
  Loader2,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/store";
import { logout } from "@/store/authSlice";
import { api } from "@/services/api";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface MenuItemProps {
  icon: React.ReactNode;
  label: string;
  description?: string;
  onClick?: () => void;
  disabled?: boolean;
  rightElement?: React.ReactNode;
}

function MenuItem({
  icon,
  label,
  description,
  onClick,
  disabled,
  rightElement,
}: MenuItemProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full flex items-center gap-4 p-4 rounded-lg bg-[--color-secondary] hover:bg-[--color-accent] transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <div className="text-[--color-muted-foreground]">{icon}</div>
      <div className="flex-1">
        <p className="text-[--color-foreground] font-medium">{label}</p>
        {description && (
          <p className="text-sm text-[--color-muted-foreground]">
            {description}
          </p>
        )}
      </div>
      {rightElement || (
        <ChevronRight className="h-5 w-5 text-[--color-muted-foreground]" />
      )}
    </button>
  );
}

export function ProfilePage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const [isVerifying, setIsVerifying] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = async () => {
    await dispatch(logout());
    router.replace("/(auth)/login");
  };

  const handleVerifyIdentity = async () => {
    if (user?.identityVerified) return;

    try {
      setIsVerifying(true);
      await api.post("/voter/verify-identity", {});
      alert("Your identity has been verified!");
      window.location.reload();
    } catch {
      alert("Failed to verify identity");
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[--color-background] p-4 md:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center">
              <div className="w-20 h-20 rounded-full bg-[--color-primary] flex items-center justify-center mb-4">
                <span className="text-3xl font-bold text-[--color-primary-foreground]">
                  {user?.email?.charAt(0).toUpperCase() || "?"}
                </span>
              </div>
              <h2 className="text-xl font-semibold text-[--color-foreground]">
                {user?.email}
              </h2>
              <div
                className={`mt-2 px-3 py-1 rounded-full text-sm font-medium ${
                  user?.identityVerified
                    ? "bg-green-500/20 text-green-500"
                    : "bg-yellow-500/20 text-yellow-500"
                }`}
              >
                {user?.identityVerified ? "Identity Verified" : "Not Verified"}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Account Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm uppercase text-[--color-muted-foreground]">
              Account
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <MenuItem
              icon={<User className="h-5 w-5" />}
              label="Edit Profile"
              onClick={() => alert("Edit Profile - Coming soon")}
            />
            <MenuItem
              icon={<Lock className="h-5 w-5" />}
              label="Change Password"
              onClick={() => alert("Change Password - Coming soon")}
            />
            <MenuItem
              icon={<Wallet className="h-5 w-5" />}
              label="Wallet Settings"
              onClick={() => alert("Wallet Settings - Coming soon")}
            />
          </CardContent>
        </Card>

        {/* Security Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm uppercase text-[--color-muted-foreground]">
              Security
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <MenuItem
              icon={<Shield className="h-5 w-5" />}
              label="Verify Identity"
              description={
                user?.identityVerified ? undefined : "Required for voting"
              }
              onClick={handleVerifyIdentity}
              disabled={isVerifying || user?.identityVerified}
              rightElement={
                isVerifying ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[--color-primary]" />
                ) : user?.identityVerified ? (
                  <Check className="h-5 w-5 text-green-500" />
                ) : undefined
              }
            />
            <MenuItem
              icon={<Fingerprint className="h-5 w-5" />}
              label="Biometric Login"
              description="Use Face ID or fingerprint"
              onClick={() => alert("Biometric Login - Coming soon")}
            />
            <MenuItem
              icon={<Key className="h-5 w-5" />}
              label="Two-Factor Authentication"
              onClick={() => alert("2FA - Coming soon")}
            />
          </CardContent>
        </Card>

        {/* About Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm uppercase text-[--color-muted-foreground]">
              About
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <MenuItem
              icon={<FileText className="h-5 w-5" />}
              label="Privacy Policy"
              onClick={() => alert("Privacy Policy - Coming soon")}
            />
            <MenuItem
              icon={<ScrollText className="h-5 w-5" />}
              label="Terms of Service"
              onClick={() => alert("Terms of Service - Coming soon")}
            />
            <div className="flex items-center gap-4 p-4 rounded-lg bg-[--color-secondary]">
              <div className="text-[--color-muted-foreground]">
                <ScrollText className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="text-[--color-foreground] font-medium">Version</p>
              </div>
              <span className="text-[--color-muted-foreground]">0.1.0</span>
            </div>
          </CardContent>
        </Card>

        {/* Logout */}
        {showLogoutConfirm ? (
          <Card className="border-[--color-destructive]/50">
            <CardContent className="pt-6">
              <p className="text-center text-[--color-foreground] mb-4">
                Are you sure you want to logout?
              </p>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowLogoutConfirm(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={handleLogout}
                >
                  Logout
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Button
            variant="outline"
            className="w-full border-[--color-destructive]/50 text-[--color-destructive] hover:bg-[--color-destructive]/10"
            onClick={() => setShowLogoutConfirm(true)}
          >
            <LogOut className="h-5 w-5 mr-2" />
            Logout
          </Button>
        )}
      </div>
    </div>
  );
}
