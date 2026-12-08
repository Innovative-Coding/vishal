import ProfileContactEditor from "@/components/ProfileContactEditor";
import { useAuth } from "@/hooks/useAuth";

const UserProfileSettings = () => {
  const auth = useAuth();
  if (!auth) return null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 text-base font-bold">Profile settings</h2>
      <ProfileContactEditor auth={auth} />
    </section>
  );
};

export default UserProfileSettings;
