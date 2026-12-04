# Test names and messages of English that hold "from a", where Database/ creates a table named a: modelled on the
# shape the census met in a deployment module's tests. None is a statement, so none names anything.

Describe 'configuration' {
    It 'should return default configuration from a package object' {
        $true | Should -Be $true
    }
    Context 'testing deployment from a package with an absolute path' {
        Write-PSFMessage -Level Verbose -Message "Merging configuration from a $type object"
    }
}
Write-Host "Execute the stored procedures for the model"
