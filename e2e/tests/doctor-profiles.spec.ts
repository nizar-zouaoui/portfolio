/**
 * Doctor public profiles (build step 4), through the gateway: a doctor of
 * its own new practice fills its public profile in the dashboard and lists
 * it; a visitor without a session goes from the home page to the doctor
 * search, finds the doctor by city, opens its page and sees the practice's
 * phone; once an administrator suspends the practice, the doctor is gone
 * from the search and its page is a 404.
 *
 * The practice is made for this test (an application approved through the
 * API), so suspending it touches no other test.
 */
import { Api, decodeToken } from "./support/api";
import { newAccount, uniqueWord } from "./support/data";
import { expect, test } from "./support/fixtures";
import { toast } from "./support/ui";

test("a listed doctor is found by a visitor and disappears when the practice is suspended", async ({
  page,
  admin,
  signIn,
  newContext,
  consoleErrors,
}) => {
  // Letters only, so the search by city finds this test's doctor alone.
  const city = `Ville${uniqueWord()}`;
  const practiceName = `Clinique ${uniqueWord()}`;
  const displayName = `Amira ${uniqueWord()}`;
  const phone = "+216 71 234 567";
  // Two 404s the browser logs as console errors, both expected: the
  // dashboard asks for the profile before the first save, and the doctor
  // page of a suspended practice is a 404 document.
  consoleErrors.allow(/status of 404/);

  const { token, practiceId } = await test.step("set-up: a doctor of its own new practice", async () => {
    const account = newAccount("profile-doctor");
    const anonymous = await Api.create();
    const { token: signUpToken } = await anonymous.signUp(account);
    const applicant = await Api.create(signUpToken);
    const application = await applicant.apply({
      practiceName,
      address: { city, street: "3 Rue de Rome" },
      phoneNumber: phone,
      licenceNumber: "TN-E2E-PROFILE",
    });
    const approved = await admin.approveApplication(application._id);
    expect(approved).toMatchObject({ status: "APPROVED", roleGranted: true });
    const doctorToken = await anonymous.login(account.email, account.password);
    await Promise.all([anonymous.dispose(), applicant.dispose()]);
    expect(decodeToken(doctorToken).practiceId).toBe(approved.practiceId);
    return { token: doctorToken, practiceId: approved.practiceId! };
  });

  const slug = await test.step("the doctor fills the public profile and lists it", async () => {
    await signIn(token);
    await page.goto("/dashboard/");
    await page.getByRole("link", { name: "Public profile", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/public-profile$/);
    await expect(page.getByRole("heading", { name: "Create your public profile" })).toBeVisible();

    await page.getByRole("textbox", { name: "Display name" }).fill(displayName);
    await page.getByRole("textbox", { name: "Title" }).fill("Dr.");
    await page.getByRole("group", { name: "Suggestions" }).getByRole("button", { name: "Orthodontics" }).click();
    await expect(page.getByRole("button", { name: "Remove Orthodontics" })).toBeVisible();
    await page.getByLabel("Languages", { exact: true }).fill("French");
    await page.getByLabel("Languages", { exact: true }).press("Enter");
    await expect(page.getByRole("button", { name: "Remove French" })).toBeVisible();
    await page.getByRole("textbox", { name: "Bio" }).fill("Gentle care for the whole family.");
    await page.getByRole("switch", { name: "Listed in the doctor search" }).check();
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(toast(page, "Profile saved")).toBeVisible();

    const doctorApi = await Api.create(token);
    const profile = await doctorApi.myDoctorProfile();
    await doctorApi.dispose();
    expect(profile).toMatchObject({
      displayName,
      title: "Dr.",
      specialities: ["Orthodontics"],
      languages: ["French"],
      isListed: true,
      practiceId,
    });
    await expect(page.getByText(new RegExp(`^Public web address: .*/doctors/${profile.slug}$`))).toBeVisible();
    await expect(page.getByRole("link", { name: "See my public page" })).toHaveAttribute(
      "href",
      new RegExp(`/doctors/${profile.slug}$`)
    );
    return profile.slug;
  });

  const { page: visitor } = await newContext();

  await test.step("a visitor without a session finds the doctor from the home page", async () => {
    await visitor.goto("/");
    await visitor
      .getByRole("region", { name: "For patients" })
      .getByRole("link", { name: "Find a dentist" })
      .click();
    await expect(visitor).toHaveURL(/\/doctors$/);
    await expect(visitor.getByRole("heading", { name: "Find a dentist", level: 1 })).toBeVisible();

    await visitor.getByRole("textbox", { name: "City" }).fill(city);
    await visitor.getByRole("button", { name: "Search" }).click();
    await expect(visitor).toHaveURL(new RegExp(`/doctors\\?city=${city}`));
    const results = visitor.getByRole("list", { name: "Dentists" });
    await expect(results.getByRole("listitem")).toHaveCount(1);
    await expect(results).toContainText(`${practiceName}, ${city}`);
    await expect(results).toContainText("Orthodontics");

    await results.getByRole("link", { name: `Dr. ${displayName}` }).click();
    await expect(visitor).toHaveURL(new RegExp(`/doctors/${slug}$`));
    await expect(visitor.getByRole("heading", { name: `Dr. ${displayName}`, level: 1 })).toBeVisible();
    await expect(visitor.getByRole("heading", { name: practiceName })).toBeVisible();
    await expect(visitor.getByRole("link", { name: phone })).toBeVisible();
    await expect(visitor.getByText("Gentle care for the whole family.")).toBeVisible();
    await expect(visitor).toHaveTitle(`Dr. ${displayName} - Dentini`);
  });

  await test.step("the public API answers only the public fields", async () => {
    const anonymous = await Api.create();
    const { items } = await anonymous.publicDoctors({ city });
    await anonymous.dispose();
    expect(items).toHaveLength(1);
    expect(Object.keys(items[0]).sort()).toEqual(
      ["bio", "displayName", "doctorId", "languages", "practice", "slug", "specialities", "title"].sort()
    );
    expect(JSON.stringify(items[0])).not.toContain(practiceId);
    // The doctor's account id is public as doctorId: the key of its free slots.
    expect(items[0].doctorId).toBe(decodeToken(token).userId);
  });

  await test.step("after the administrator suspends the practice, the doctor is gone", async () => {
    await admin.setPracticeStatus(practiceId, "SUSPENDED");

    await visitor.goto(`/doctors?city=${city}`);
    await expect(visitor.getByText(/^No dentist matches this search\./)).toBeVisible();
    await expect(visitor.getByRole("link", { name: `Dr. ${displayName}` })).toHaveCount(0);

    const response = await visitor.goto(`/doctors/${slug}`);
    expect(response?.status()).toBe(404);
    await expect(visitor.getByRole("heading", { name: "Doctor not found" })).toBeVisible();

    const anonymous = await Api.create();
    expect((await anonymous.publicDoctor(slug)).status()).toBe(404);
    await anonymous.dispose();
  });
});
