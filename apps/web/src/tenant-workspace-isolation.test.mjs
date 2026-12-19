  const replacement = appSource.match(/function replaceActiveTenantContext[\s\S]*?(?=async function request)/)?.[0];
  assert.ok(replacement, "tenant context replacement helper must exist");
  assert.doesNotMatch(replacement, /ulms:tenant-context-changed/);
  assert.match(
    authSource,
    /if \(changed && typeof window !== "undefined"\)\s*\{\s*window\.dispatchEvent\(new Event\("ulms:tenant-context-changed"\)\);/
  );
});
