"use client";

import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { updateSettingsAction } from "@/server/actions/owner";
import { BANKS } from "@/lib/vietqr";

type R = {
  name: string;
  address: string | null;
  phone: string | null;
  bankBin: string | null;
  bankAccountNo: string | null;
  bankAccountName: string | null;
};

export function SettingsForm({ restaurant }: { restaurant: R }) {
  const toast = useToast();
  const [state, action, pending] = useActionState(updateSettingsAction, undefined);

  useEffect(() => {
    if (state?.ok) toast("success", "Đã lưu cài đặt");
  }, [state, toast]);

  return (
    <form action={action} className="space-y-6">
      {state?.error && (
        <p role="alert" className="rounded-2xl border border-ink/10 bg-bubble/60 px-4 py-3 font-bold">
          {state.error}
        </p>
      )}
      <section className="pop space-y-4 rounded-3xl bg-paper p-5">
        <h3 className="text-xl font-extrabold">Thông tin quán</h3>
        <Field label="Tên quán" htmlFor="name">
          <Input id="name" name="name" defaultValue={restaurant.name} required />
        </Field>
        <Field label="Địa chỉ" htmlFor="address">
          <Input id="address" name="address" defaultValue={restaurant.address ?? ""} />
        </Field>
        <Field label="Số điện thoại" htmlFor="phone">
          <Input id="phone" name="phone" type="tel" defaultValue={restaurant.phone ?? ""} />
        </Field>
      </section>

      <section className="pop space-y-4 rounded-3xl bg-paper p-5">
        <div>
          <h3 className="text-xl font-extrabold">Nhận chuyển khoản (VietQR)</h3>
          <p className="text-sm text-ink-soft">Khi khách bấm Tính tiền và chọn Chuyển khoản, app sẽ hiện mã QR có sẵn số tiền + mã hóa đơn.</p>
        </div>
        <Field label="Ngân hàng" htmlFor="bankBin">
          <Select id="bankBin" name="bankBin" defaultValue={restaurant.bankBin ?? ""}>
            <option value="">— Chưa cài đặt —</option>
            {BANKS.map((b) => (
              <option key={b.bin} value={b.bin}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Số tài khoản" htmlFor="bankAccountNo">
          <Input id="bankAccountNo" name="bankAccountNo" inputMode="numeric" defaultValue={restaurant.bankAccountNo ?? ""} />
        </Field>
        <Field label="Tên chủ tài khoản" htmlFor="bankAccountName" hint="Viết không dấu, đúng như trên app ngân hàng">
          <Input id="bankAccountName" name="bankAccountName" defaultValue={restaurant.bankAccountName ?? ""} className="uppercase" />
        </Field>
      </section>

      <Button type="submit" size="lg" loading={pending}>
        Lưu cài đặt
      </Button>
    </form>
  );
}
