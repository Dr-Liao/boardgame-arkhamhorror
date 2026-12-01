export async function openCampaignPicker(page, setup) {
  await setup.getByRole('button', { name: '选择战役', exact: true }).click()
  return page.getByRole('dialog', { name: '选择战役', exact: true })
}

const SEASON_TWO_CAMPAIGNS = new Set(['brethrenOfAsh', 'childrenOfBlood'])

export async function selectCampaign(page, setup, campaignId) {
  const picker = await openCampaignPicker(page, setup)
  const tabName = campaignId.startsWith('returnTo')
    ? '重返系列'
    : SEASON_TWO_CAMPAIGNS.has(campaignId)
      ? '第二季'
      : '第一季'
  await picker.getByRole('tab', { name: tabName, exact: true }).click()
  await picker.locator(`[data-campaign-id="${campaignId}"]`).click()
  await picker.getByRole('button', { name: '确认选择', exact: true }).click()
}
