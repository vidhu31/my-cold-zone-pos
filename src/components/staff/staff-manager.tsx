"use client";

import { useMemo, useRef, useState } from "react";
import { AttendanceStatus, PaymentMethod } from "@prisma/client";
import {
  Banknote,
  CalendarCheck,
  Edit2,
  FileText,
  Plus,
  Printer,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBanner } from "@/components/shared/status-banner";
import type {
  EmployeeDTO,
  SalaryRecordDTO,
  StaffOverviewPayload,
} from "@/lib/staff-query";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface StaffManagerProps {
  shopName: string;
  currencySymbol: string;
  initial: StaffOverviewPayload;
}

interface EmployeeFormState {
  id?: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  designation: string;
  joiningDate: string;
  baseSalary: string;
  isActive: boolean;
}

interface SalaryFormState {
  employee: EmployeeDTO;
  workingDays: string;
  presentDays: string;
  attendanceDeduction: string;
  bonus: string;
  advanceDeduction: string;
  otherDeductions: string;
  notes: string;
}

export function StaffManager({
  shopName,
  currencySymbol: sym,
  initial,
}: StaffManagerProps) {
  const reqIdRef = useRef(0);
  const [data, setData] = useState<StaffOverviewPayload>(initial);
  const [tab, setTab] = useState<"salary" | "attendance" | "profiles">("salary");
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Employee modal
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [empSaving, setEmpSaving] = useState(false);
  const [empForm, setEmpForm] = useState<EmployeeFormState>({
    name: "",
    phone: "",
    email: "",
    address: "",
    designation: "Counter Staff",
    joiningDate: initial.date,
    baseSalary: "10000.00",
    isActive: true,
  });

  // Salary calculation modal
  const [salaryForm, setSalaryForm] = useState<SalaryFormState | null>(null);
  const [salarySaving, setSalarySaving] = useState(false);

  // Pay salary modal
  const [payTarget, setPayTarget] = useState<{
    employee: EmployeeDTO;
    salary: SalaryRecordDTO;
  } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [payReference, setPayReference] = useState("");
  const [paySaving, setPaySaving] = useState(false);

  // Printable Salary Slip modal
  const [slipTarget, setSlipTarget] = useState<{
    employee: EmployeeDTO;
    salary: SalaryRecordDTO;
  } | null>(null);

  const activeEmployees = useMemo(
    () => data.employees.filter((e) => e.isActive),
    [data.employees]
  );

  const payrollTotals = useMemo(() => {
    let totalNet = 0;
    let totalPaid = 0;
    for (const s of Object.values(data.salariesByEmployee)) {
      totalNet += Number(s.netSalary);
      totalPaid += Number(s.paidAmount);
    }
    return {
      totalNet: totalNet.toFixed(2),
      totalPaid: totalPaid.toFixed(2),
      balance: Math.max(0, totalNet - totalPaid).toFixed(2),
    };
  }, [data.salariesByEmployee]);

  async function refreshOverview(next?: { date?: string; month?: number; year?: number }) {
    const reqId = ++reqIdRef.current;
    const date = next?.date ?? data.date;
    const month = next?.month ?? data.month;
    const year = next?.year ?? data.year;
    setLoadingOverview(true);
    try {
      const res = await fetch(
        `/api/staff/overview?date=${encodeURIComponent(date)}&month=${month}&year=${year}`
      );
      if (reqId !== reqIdRef.current) return;
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setBanner({ type: "error", message: json.error ?? "Failed to load staff data." });
        return;
      }
      const nextPayload = (await res.json()) as StaffOverviewPayload;
      if (reqId !== reqIdRef.current) return;
      setData(nextPayload);
    } catch {
      if (reqId !== reqIdRef.current) return;
      setBanner({ type: "error", message: "Network error while loading staff data. Check Wi-Fi and try again." });
    } finally {
      if (reqId === reqIdRef.current) {
        setLoadingOverview(false);
      }
    }
  }

  function openAddEmployee() {
    setEmpForm({
      name: "",
      phone: "",
      email: "",
      address: "",
      designation: "Counter Staff",
      joiningDate: data.date,
      baseSalary: "10000.00",
      isActive: true,
    });
    setEmpModalOpen(true);
  }

  function openEditEmployee(emp: EmployeeDTO) {
    setEmpForm({
      id: emp.id,
      name: emp.name,
      phone: emp.phone,
      email: emp.email ?? "",
      address: emp.address ?? "",
      designation: emp.designation,
      joiningDate: emp.joiningDate,
      baseSalary: emp.baseSalary,
      isActive: emp.isActive,
    });
    setEmpModalOpen(true);
  }

  async function handleSaveEmployee(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setEmpSaving(true);
    try {
      const url = empForm.id ? `/api/staff/${empForm.id}` : "/api/staff";
      const method = empForm.id ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(empForm),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: json.error ?? "Failed to save staff member." });
        return;
      }
      setEmpModalOpen(false);
      await refreshOverview();
      setBanner({
        type: "success",
        message: empForm.id ? "Staff profile updated." : "Staff member added.",
      });
    } catch {
      setBanner({ type: "error", message: "Network error while saving staff member." });
    } finally {
      setEmpSaving(false);
    }
  }

  async function handleMarkAttendance(employeeId: string, status: AttendanceStatus) {
    setBanner(null);
    // Optimistic UI update for snappy tablet tapping
    setData((prev) => ({
      ...prev,
      dayAttendance: { ...prev.dayAttendance, [employeeId]: status },
    }));

    try {
      const res = await fetch("/api/staff/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, date: data.date, status }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setBanner({ type: "error", message: json.error ?? "Failed to mark attendance." });
      }
    } catch {
      setBanner({ type: "error", message: "Network error while marking attendance." });
    }
    await refreshOverview();
  }

  function openSalaryCalculator(emp: EmployeeDTO) {
    const existing = data.salariesByEmployee[emp.id];
    const att = data.monthlySummaryByEmployee[emp.id] ?? {
      present: 0,
      halfDay: 0,
      absent: 0,
      leave: 0,
      effectiveDays: 0,
    };

    if (existing) {
      setSalaryForm({
        employee: emp,
        workingDays: String(existing.workingDays),
        presentDays: existing.presentDays,
        attendanceDeduction: existing.attendanceDeduction,
        bonus: existing.bonus,
        advanceDeduction: existing.advanceDeduction,
        otherDeductions: existing.otherDeductions,
        notes: existing.notes ?? "",
      });
      return;
    }

    const workingDays = data.daysInMonth;
    const absentUnits = att.absent + att.halfDay * 0.5;
    const baseNum = Number(emp.baseSalary);
    const suggestedDeduction =
      workingDays > 0 ? ((baseNum / workingDays) * absentUnits).toFixed(2) : "0.00";
    const suggestedPresent =
      att.present + att.halfDay + att.absent + att.leave > 0
        ? String(att.effectiveDays)
        : String(workingDays);

    setSalaryForm({
      employee: emp,
      workingDays: String(workingDays),
      presentDays: suggestedPresent,
      attendanceDeduction: suggestedDeduction,
      bonus: "0.00",
      advanceDeduction: "0.00",
      otherDeductions: "0.00",
      notes: "",
    });
  }

  const salaryNetPreview = useMemo(() => {
    if (!salaryForm) return "0.00";
    const base = Number(salaryForm.employee.baseSalary) || 0;
    const attDed = Number(salaryForm.attendanceDeduction) || 0;
    const bonus = Number(salaryForm.bonus) || 0;
    const adv = Number(salaryForm.advanceDeduction) || 0;
    const other = Number(salaryForm.otherDeductions) || 0;
    return Math.max(0, base - attDed + bonus - adv - other).toFixed(2);
  }, [salaryForm]);

  async function handleSaveSalary(e: React.FormEvent) {
    e.preventDefault();
    if (!salaryForm) return;
    setBanner(null);
    setSalarySaving(true);
    try {
      const res = await fetch("/api/staff/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: salaryForm.employee.id,
          month: data.month,
          year: data.year,
          workingDays: Number(salaryForm.workingDays),
          presentDays: salaryForm.presentDays,
          attendanceDeduction: salaryForm.attendanceDeduction || "0",
          bonus: salaryForm.bonus || "0",
          advanceDeduction: salaryForm.advanceDeduction || "0",
          otherDeductions: salaryForm.otherDeductions || "0",
          notes: salaryForm.notes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: json.error ?? "Failed to save salary." });
        return;
      }
      const empName = salaryForm.employee.name;
      setSalaryForm(null);
      await refreshOverview();
      setBanner({ type: "success", message: `Salary saved for ${empName}.` });
    } catch {
      setBanner({ type: "error", message: "Network error while saving salary." });
    } finally {
      setSalarySaving(false);
    }
  }

  async function handlePaySalary(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    setBanner(null);
    setPaySaving(true);
    try {
      const res = await fetch(`/api/staff/salary/${payTarget.salary.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: payAmount,
          method: payMethod,
          reference: payReference,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: json.error ?? "Payment failed." });
        return;
      }
      const empName = payTarget.employee.name;
      setPayTarget(null);
      setPayReference("");
      await refreshOverview();
      setBanner({ type: "success", message: `Salary payment recorded for ${empName}.` });
    } catch {
      setBanner({ type: "error", message: "Network error while recording salary payment." });
    } finally {
      setPaySaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Staff &amp; Salary</h1>
          <p className="text-sm text-muted-foreground">
            Manage shop staff, daily attendance, monthly salaries, and salary slips.
          </p>
        </div>
        <Button className="h-11" onClick={openAddEmployee}>
          <Plus className="h-4 w-4" />
          Add Staff Member
        </Button>
      </div>

      {banner && <StatusBanner type={banner.type} message={banner.message} />}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Staff</CardDescription>
            <CardTitle className="flex items-center justify-between text-2xl">
              <span>{activeEmployees.length}</span>
              <Users className="h-5 w-5 text-muted-foreground" />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data.employees.length} total staff profiles
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>
              {MONTH_NAMES[data.month - 1]} {data.year} Payroll
            </CardDescription>
            <CardTitle className="flex items-center justify-between text-2xl text-primary">
              <span>
                {sym}
                {payrollTotals.totalNet}
              </span>
              <Wallet className="h-5 w-5 text-muted-foreground" />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Calculated net salary total
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Paid This Month</CardDescription>
            <CardTitle className="flex items-center justify-between text-2xl text-emerald-700">
              <span>
                {sym}
                {payrollTotals.totalPaid}
              </span>
              <Banknote className="h-5 w-5 text-muted-foreground" />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Salary payouts recorded
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Balance</CardDescription>
            <CardTitle className="flex items-center justify-between text-2xl">
              <span>
                {sym}
                {payrollTotals.balance}
              </span>
              <CalendarCheck className="h-5 w-5 text-muted-foreground" />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Remaining payable for month
          </CardContent>
        </Card>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "salary", label: "Monthly Salary & Slips", Icon: Wallet },
            { id: "attendance", label: "Daily Attendance", Icon: UserCheck },
            { id: "profiles", label: "Staff List", Icon: Users },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={
              tab === id
                ? "inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
                : "inline-flex h-11 items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium hover:bg-muted"
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: MONTHLY SALARY */}
      {tab === "salary" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Monthly Salary — {MONTH_NAMES[data.month - 1]} {data.year}{" "}
                  {loadingOverview ? "(Loading...)" : ""}
                </CardTitle>
                <CardDescription>
                  Attendance deductions auto-calculate from marked Absent / Half-Day records.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Select
                  className="h-11 w-36"
                  value={String(data.month)}
                  onChange={(e) => refreshOverview({ month: Number(e.target.value) })}
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option key={name} value={String(idx + 1)}>
                      {name}
                    </option>
                  ))}
                </Select>
                <Input
                  type="number"
                  inputMode="numeric"
                  className="h-11 w-24"
                  value={data.year}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    if (y >= 2020 && y <= 2100) refreshOverview({ year: y });
                  }}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {activeEmployees.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                No staff members added yet. Click <strong>Add Staff Member</strong> to get started.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff</TableHead>
                    <TableHead>Base Salary</TableHead>
                    <TableHead>Attendance (P / H / A)</TableHead>
                    <TableHead>Net Salary</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeEmployees.map((emp) => {
                    const att = data.monthlySummaryByEmployee[emp.id] ?? {
                      present: 0,
                      halfDay: 0,
                      absent: 0,
                      leave: 0,
                      effectiveDays: 0,
                    };
                    const salary = data.salariesByEmployee[emp.id];
                    const remaining = salary
                      ? Math.max(0, Number(salary.netSalary) - Number(salary.paidAmount))
                      : 0;

                    return (
                      <TableRow key={emp.id}>
                        <TableCell>
                          <div className="font-medium">{emp.name}</div>
                          <div className="text-xs text-muted-foreground">{emp.designation}</div>
                        </TableCell>
                        <TableCell>
                          {sym}
                          {emp.baseSalary}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="text-emerald-700 font-medium">{att.present}P</span> /{" "}
                          <span className="text-amber-700 font-medium">{att.halfDay}H</span> /{" "}
                          <span className="text-red-700 font-medium">{att.absent}A</span>
                        </TableCell>
                        <TableCell className="font-semibold">
                          {salary ? `${sym}${salary.netSalary}` : "Not calculated"}
                        </TableCell>
                        <TableCell>
                          {salary ? `${sym}${salary.paidAmount}` : "—"}
                        </TableCell>
                        <TableCell>
                          {!salary ? (
                            <Badge variant="outline">PENDING</Badge>
                          ) : salary.status === "PAID" ? (
                            <Badge variant="success">PAID</Badge>
                          ) : salary.status === "PARTIAL" ? (
                            <Badge variant="warning">PARTIAL</Badge>
                          ) : (
                            <Badge variant="secondary">{salary.status}</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-10 px-3"
                              onClick={() => openSalaryCalculator(emp)}
                            >
                              {salary ? "Edit" : "Calculate"}
                            </Button>
                            {salary && remaining > 0 && (
                              <Button
                                size="sm"
                                className="h-10 px-3.5"
                                onClick={() => {
                                  setPayTarget({ employee: emp, salary });
                                  setPayAmount(remaining.toFixed(2));
                                  setPayMethod(PaymentMethod.CASH);
                                  setPayReference("");
                                }}
                              >
                                Pay
                              </Button>
                            )}
                            {salary && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-10 px-3"
                                onClick={() => setSlipTarget({ employee: emp, salary })}
                                title="View / Print Salary Slip"
                              >
                                <FileText className="h-4 w-4" />
                                Slip
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 2: DAILY ATTENDANCE */}
      {tab === "attendance" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Daily Attendance — {data.date}</CardTitle>
                <CardDescription>Tap a status button to mark today&apos;s attendance.</CardDescription>
              </div>
              <Input
                type="date"
                className="h-11 w-44"
                value={data.date}
                onChange={(e) => refreshOverview({ date: e.target.value })}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeEmployees.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                Add staff members first to mark attendance.
              </div>
            ) : (
              activeEmployees.map((emp) => {
                const current = data.dayAttendance[emp.id];
                return (
                  <div
                    key={emp.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/20 p-3.5"
                  >
                    <div>
                      <p className="font-semibold">{emp.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {emp.designation} • {emp.phone}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { status: AttendanceStatus.PRESENT, label: "Present" },
                          { status: AttendanceStatus.HALF_DAY, label: "Half-Day" },
                          { status: AttendanceStatus.ABSENT, label: "Absent" },
                          { status: AttendanceStatus.LEAVE, label: "Paid Leave" },
                        ] as const
                      ).map(({ status, label }) => (
                        <Button
                          key={status}
                          type="button"
                          size="sm"
                          className="h-11 px-4"
                          variant={current === status ? "default" : "outline"}
                          onClick={() => handleMarkAttendance(emp.id, status)}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 3: STAFF PROFILES */}
      {tab === "profiles" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Staff Directory ({data.employees.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {data.employees.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                No staff members yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Monthly Salary</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Edit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.employees.map((emp) => (
                    <TableRow key={emp.id} className={!emp.isActive ? "opacity-60" : undefined}>
                      <TableCell className="font-medium">{emp.name}</TableCell>
                      <TableCell>{emp.phone}</TableCell>
                      <TableCell>{emp.designation}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {emp.joiningDate}
                      </TableCell>
                      <TableCell className="font-semibold">
                        {sym}
                        {emp.baseSalary}
                      </TableCell>
                      <TableCell>
                        <Badge variant={emp.isActive ? "success" : "secondary"}>
                          {emp.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-10 w-10"
                          onClick={() => openEditEmployee(emp)}
                          aria-label={`Edit ${emp.name}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add / Edit Employee Modal */}
      {empModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {empForm.id ? "Edit Staff Member" : "Add Staff Member"}
              </h2>
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEmployee} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="emp-name">Full Name</Label>
                  <Input
                    id="emp-name"
                    value={empForm.name}
                    onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emp-phone">Phone Number</Label>
                  <Input
                    id="emp-phone"
                    type="tel"
                    inputMode="tel"
                    className="h-11"
                    value={empForm.phone}
                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emp-role">Role / Designation</Label>
                  <Input
                    id="emp-role"
                    placeholder="e.g. Shake Maker, Cashier, Helper"
                    value={empForm.designation}
                    onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emp-salary">Monthly Base Salary ({sym})</Label>
                  <Input
                    id="emp-salary"
                    inputMode="decimal"
                    className="h-11"
                    value={empForm.baseSalary}
                    onChange={(e) => setEmpForm({ ...empForm, baseSalary: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emp-join">Joining Date</Label>
                  <Input
                    id="emp-join"
                    type="date"
                    value={empForm.joiningDate}
                    onChange={(e) => setEmpForm({ ...empForm, joiningDate: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="emp-addr">Address (Optional)</Label>
                  <Input
                    id="emp-addr"
                    value={empForm.address}
                    onChange={(e) => setEmpForm({ ...empForm, address: e.target.value })}
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input"
                  checked={empForm.isActive}
                  onChange={(e) => setEmpForm({ ...empForm, isActive: e.target.checked })}
                />
                Currently active employee
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEmpModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={empSaving}>
                  {empSaving ? "Saving..." : empForm.id ? "Save Changes" : "Add Staff"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Salary Calculation Modal */}
      {salaryForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                Calculate Salary — {salaryForm.employee.name}
              </h2>
              <button
                type="button"
                onClick={() => setSalaryForm(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">
              {MONTH_NAMES[data.month - 1]} {data.year} • Base Salary:{" "}
              <strong>
                {sym}
                {salaryForm.employee.baseSalary}
              </strong>
            </p>
            <form onSubmit={handleSaveSalary} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Working Days in Month</Label>
                  <Input
                    type="number"
                    inputMode="numeric"
                    className="h-11"
                    min={1}
                    max={31}
                    value={salaryForm.workingDays}
                    onChange={(e) =>
                      setSalaryForm({ ...salaryForm, workingDays: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Present Days</Label>
                  <Input
                    inputMode="decimal"
                    className="h-11"
                    value={salaryForm.presentDays}
                    onChange={(e) =>
                      setSalaryForm({ ...salaryForm, presentDays: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Attendance Deduction ({sym})</Label>
                  <Input
                    inputMode="decimal"
                    className="h-11"
                    value={salaryForm.attendanceDeduction}
                    onChange={(e) =>
                      setSalaryForm({ ...salaryForm, attendanceDeduction: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Bonus ({sym})</Label>
                  <Input
                    inputMode="decimal"
                    className="h-11"
                    value={salaryForm.bonus}
                    onChange={(e) => setSalaryForm({ ...salaryForm, bonus: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Advance Deduction ({sym})</Label>
                  <Input
                    inputMode="decimal"
                    className="h-11"
                    value={salaryForm.advanceDeduction}
                    onChange={(e) =>
                      setSalaryForm({ ...salaryForm, advanceDeduction: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Other Deductions ({sym})</Label>
                  <Input
                    inputMode="decimal"
                    className="h-11"
                    value={salaryForm.otherDeductions}
                    onChange={(e) =>
                      setSalaryForm({ ...salaryForm, otherDeductions: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Notes (Optional)</Label>
                <Input
                  placeholder="e.g. Festival bonus or cash advance recovery"
                  value={salaryForm.notes}
                  onChange={(e) => setSalaryForm({ ...salaryForm, notes: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg bg-muted/70 px-4 py-3">
                <span className="font-semibold">Net Payable Salary</span>
                <span className="text-xl font-bold text-primary">
                  {sym}
                  {salaryNetPreview}
                </span>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setSalaryForm(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={salarySaving}>
                  {salarySaving ? "Saving..." : "Save Salary"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Salary Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Pay Salary — {payTarget.employee.name}</h2>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handlePaySalary} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Amount ({sym})</Label>
                <Input
                  inputMode="decimal"
                  className="h-11"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                >
                  <option value={PaymentMethod.CASH}>Cash</option>
                  <option value={PaymentMethod.UPI}>UPI</option>
                  <option value={PaymentMethod.CARD}>Bank / Card</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Reference / Note (Optional)</Label>
                <Input
                  placeholder="e.g. UPI ref or cash paid at counter"
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setPayTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={paySaving}>
                  {paySaving ? "Recording..." : "Confirm Payment"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Salary Slip Modal */}
      {slipTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border bg-card p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Salary Slip</h2>
              <button
                type="button"
                onClick={() => setSlipTarget(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close salary slip"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex justify-center rounded-lg border bg-muted/40 p-4">
              <div
                id="thermal-receipt-print"
                className="w-[80mm] bg-white p-4 font-mono text-xs text-black shadow-xs"
              >
                <div className="border-b border-dashed border-black pb-2 text-center">
                  <div className="text-sm font-bold uppercase">{shopName}</div>
                  <div className="text-[11px]">SALARY SLIP</div>
                  <div className="text-[10px]">
                    {MONTH_NAMES[slipTarget.salary.month - 1]} {slipTarget.salary.year}
                  </div>
                </div>

                <div className="space-y-1 border-b border-dashed border-black py-2 text-[11px]">
                  <div className="flex justify-between">
                    <span>Employee:</span>
                    <span className="font-bold">{slipTarget.employee.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Role:</span>
                    <span>{slipTarget.employee.designation}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Days (Present/Total):</span>
                    <span>
                      {slipTarget.salary.presentDays} / {slipTarget.salary.workingDays}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 border-b border-dashed border-black py-2 text-[11px]">
                  <div className="flex justify-between">
                    <span>Base Salary</span>
                    <span>
                      {sym}
                      {slipTarget.salary.baseSalary}
                    </span>
                  </div>
                  {Number(slipTarget.salary.bonus) > 0 && (
                    <div className="flex justify-between">
                      <span>+ Bonus</span>
                      <span>
                        {sym}
                        {slipTarget.salary.bonus}
                      </span>
                    </div>
                  )}
                  {Number(slipTarget.salary.attendanceDeduction) > 0 && (
                    <div className="flex justify-between">
                      <span>- Attendance Ded.</span>
                      <span>
                        {sym}
                        {slipTarget.salary.attendanceDeduction}
                      </span>
                    </div>
                  )}
                  {Number(slipTarget.salary.advanceDeduction) > 0 && (
                    <div className="flex justify-between">
                      <span>- Advance Ded.</span>
                      <span>
                        {sym}
                        {slipTarget.salary.advanceDeduction}
                      </span>
                    </div>
                  )}
                  {Number(slipTarget.salary.otherDeductions) > 0 && (
                    <div className="flex justify-between">
                      <span>- Other Ded.</span>
                      <span>
                        {sym}
                        {slipTarget.salary.otherDeductions}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 font-bold">
                    <span>NET SALARY</span>
                    <span>
                      {sym}
                      {slipTarget.salary.netSalary}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Paid Amount</span>
                    <span>
                      {sym}
                      {slipTarget.salary.paidAmount}
                    </span>
                  </div>
                </div>

                <div className="pt-2 text-center text-[10px]">
                  Status: {slipTarget.salary.status}
                </div>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <Button className="h-11 flex-1" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print Slip
              </Button>
              <Button variant="outline" className="h-11" onClick={() => setSlipTarget(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
