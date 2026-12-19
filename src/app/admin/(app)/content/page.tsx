import { requireUser } from "@/lib/auth";
import { read } from "@/lib/db";
import { saveStories } from "@/lib/actions";
import { Flash, val } from "@/components/admin";

export default async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["SUPER_ADMIN"]);
  const sp = await searchParams;
  const s = (await read()).settings.stories;
  const F = ({ k, label }: { k: keyof typeof s; label: string }) => (
    <div className="ad-field"><label htmlFor={k}>{label}</label><input id={k} type="url" name={k} defaultValue={s[k]} placeholder="https://www.youtube.com/watch?v=…" maxLength={500} /></div>
  );
  return (
    <>
      <div className="ad-head"><div><h1>Story videos</h1><p className="lede">The four video buttons on the public page open these links. YouTube, Vimeo and direct .mp4 links play inside the page. Leave a field empty to show a &ldquo;coming soon&rdquo; message.</p></div></div>
      <Flash msg={val(sp.msg)} err={val(sp.err)} />
      <section className="ad-card tile">
        <form action={saveStories} className="ad-form">
          <F k="main" label="Watch youth stories (main video)" />
          <F k="volunteering" label="Volunteering testimonial" />
          <F k="teaching" label="Teaching testimonial" />
          <F k="talent" label="Talent testimonial" />
          <div><button className="ad-btn" type="submit">Save</button></div>
        </form>
      </section>
    </>
  );
}
