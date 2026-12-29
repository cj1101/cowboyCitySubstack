"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { useAuth } from "@/components/auth/AuthProvider";
import { RealmWordmark } from "@/components/brand/RealmWordmark";
import { PersonName } from "@/components/profile/PersonName";
import { SearchBox } from "@/components/search/SearchBox";
import { FactionSwitcher } from "@/components/factions/FactionSwitcher";
import { canUseRealm, isSheriff } from "@/lib/membership";
import { getClientDb } from "@/lib/firebase";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { notificationsQuery, toNotification } from "@/lib/firestore/notifications";
import { subscribeConversations } from "@/lib/firestore/messages";
import type { AppNotification } from "@/lib/types";

const NAV_LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/play", label: "Play" },
  { href: "/data", label: "Data" },
  { href: "/guide", label: "Guide" },
] as const;

const TAB_LINKS = NAV_LINKS;

const SECTION_OF: Record<string, string> = {
  // Unified feed: /feed is the one stream (app + Instagram + News);
  // /instagram is a legacy redirect to /feed?source=instagram and /news
  // is the journal the feed's news cards link into — all Dashboard section.
  "/feed": "/", "/forum": "/", "/treaties": "/", "/situations": "/", "/news": "/", "/instagram": "/", "/cities": "/", "/posts": "/", "/messages": "/play",
  "/economy": "/data", "/movement": "/data", "/buildings": "/data", "/world": "/data", "/maps": "/data", "/timeline": "/data", "/master-timeline": "/data", "/lore-graph": "/data",
  "/information": "/guide",
};
function linkActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || SECTION_OF[pathname] === "/" || Object.keys(SECTION_OF).some(k => SECTION_OF[k] === "/" && pathname.startsWith(k + "/"));
  if (pathname === href || pathname.startsWith(`${href}/`)) return true;
  return Object.keys(SECTION_OF).some(k => SECTION_OF[k] === href && (pathname === k || pathname.startsWith(k + "/")));
}

export function NavBar() {
  const { user, profile, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const navClass = (href: string) =>
    linkActive(pathname, href)
      ? "text-sm font-bold text-accent-gold whitespace-nowrap"
      : "text-text-muted text-sm hover:text-accent-gold whitespace-nowrap";
  const [notices, setNotices] = useState<AppNotification[]>([]);
  const [noticesReady, setNoticesReady] = useState(false);
  const [noticeError, setNoticeError] = useState("");
  const [dms, setDms] = useState(0);
  const member = !!user && canUseRealm(profile);
  const sheriff = isSheriff(profile, user?.email);

  useEffect(() => {
    document.documentElement.classList.toggle("has-tabbar", member);
    return () => document.documentElement.classList.remove("has-tabbar");
  }, [member]);

  useEffect(() => {
    if (!user || !member) {
      setNotices([]);
      setNoticesReady(false);
      setNoticeError("");
      setDms(0);
      return;
    }
    const unsubNotes = onSnapshot(
      notificationsQuery(user.uid),
      (snap) => {
        setNotices(snap.docs.map((d) => toNotification(d.id, d.data())));
        setNoticesReady(true);
        setNoticeError("");
      },
      () => {
        setNoticeError("Couldn't load notices.");
        setNoticesReady(true);
      }
    );
    let reads: Record<string, number> = {};
    const unsubReads = onSnapshot(collection(getClientDb(), "users", user.uid, "reads"), (snap) => {
      reads = {};
      snap.docs.forEach((d) => {
        reads[d.id] = d.data().lastReadAt?.toMillis?.() ?? 0;
      });
    });
    const unsubDms = subscribeConversations(user.uid, (conversations) => {
      setDms(
        conversations.filter((conversation) => {
          const at = conversation.lastMessageAt?.toMillis?.() ?? 0;
          return at > (reads[conversation.id] ?? 0) && conversation.lastSenderUid !== user.uid;
        }).length
      );
    });
    return () => {
      unsubNotes();
      unsubReads();
      unsubDms();
    };
  }, [user, member]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  if (loading) {
    return (
      <nav className="hud">
        <span className="realm-wordmark inline-flex items-center min-w-0">
          <RealmWordmark compact className="sm:hidden" />
          <RealmWordmark className="hidden sm:block" />
        </span>
        <span className="text-text-muted text-sm">Loading…</span>
      </nav>
    );
  }

  return (
    <>
      <nav className="hud">
        <Link href="/" className="realm-wordmark inline-flex items-center shrink-0" aria-label="Cowboy City home">
          <RealmWordmark compact className="sm:hidden" />
          <RealmWordmark className="hidden sm:block" />
        </Link>

        {user && member && (
          <div className="nav-links hidden md:flex">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} prefetch={false} className={navClass(link.href)}>
                {link.label}
              </Link>
            ))}
            <SearchBox />
            {sheriff && (
              <Link href="/sheriff" className="text-accent-gold text-sm hover:text-accent-gold-hover font-bold whitespace-nowrap">
                Sheriff
              </Link>
            )}
          </div>
        )}

        <div className="nav-actions">
          {user && member && (
            <NotificationBell
              uid={user.uid}
              items={notices}
              ready={noticesReady}
              loadError={noticeError}
              placement="header"
            />
          )}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                <FactionSwitcher />
                {member && (
                  <Link href="/messages" className="text-sm text-text-muted hover:text-accent-gold min-h-11 inline-flex items-center">
                    Mail{dms > 0 ? ` (${dms})` : ""}
                  </Link>
                )}
                {(profile?.displayName || profile?.minecraftUsername) && (
                  <Link href="/settings" className="text-text-muted text-sm hidden xl:inline-flex max-w-[280px] hover:text-accent-gold">
                    <PersonName
                      uid={user.uid}
                      name={profile.displayName || "Member"}
                      email={profile.email || user.email}
                      minecraftUsername={profile.minecraftUsername}
                      avatarUrl={profile.avatarUrl}
                      isAdmin={profile.isAdmin}
                      ownsCity={profile.ownsCity}
                    />
                  </Link>
                )}
                <button type="button" onClick={handleLogout} className="btn btn-secondary text-sm px-4 py-2">
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="btn btn-secondary text-sm px-4 py-2">Sign In</Link>
                <Link href="/signup" className="btn text-sm px-4 py-2">Sign Up</Link>
              </>
            )}
          </div>
          {user && member && (
            <span className="md:hidden flex items-center gap-3">
              <Link href="/search" className="text-sm text-text-muted" aria-label="Search">Search</Link>
              <Link href="/settings" className="text-sm text-text-muted">Settings</Link>
            </span>
          )}
          {!user && (
            <span className="md:hidden flex items-center gap-2">
              <Link href="/login" className="btn btn-secondary text-sm px-3 py-2">Sign In</Link>
              <Link href="/signup" className="btn text-sm px-3 py-2">Sign Up</Link>
            </span>
          )}
        </div>
      </nav>


      {member && (
        <nav className="tabbar md:hidden" aria-label="Primary">
          {TAB_LINKS.map((link) => {
            const active = linkActive(pathname, link.href);
            const badge = link.href === "/play" && dms > 0 ? dms : 0;
            return (
              <Link key={link.href} href={link.href} prefetch={false} className={active ? "tabbar-link is-active" : "tabbar-link"}>
                <span>{link.label}</span>
                {badge > 0 && <span className="tabbar-badge">{badge}</span>}
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}
